// /api/team — accounts that need admin rights: sign-up, and the owner's
// "Manage people" panel (list, disable, delete, reset password, set role, add).
import { randomBytes } from 'node:crypto'
import { admin, body, caller, fail, send, httpError, isOwner, handleOf, handleToEmail, onlyPost, rateLimit, clientIp } from './_lib.js'

const HANDLE_RE = /^[A-Za-z0-9_]{3,30}$/
const ROLE_RE = /^[a-z][a-z0-9_-]{0,31}$/
const OWNER_HANDLE = String(process.env.OWNER_HANDLE || '').trim().toLowerCase()
const FOREVER = '876000h'

function tempPassword() {
  return randomBytes(6).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) + '7a'
}

async function signupConfig() {
  const { data } = await admin().from('app_config').select('value').eq('key', 'signup').maybeSingle()
  return (data && data.value) || { signup: 'anyone', signupRoles: ['member'], defaultRole: 'member' }
}

function member(u) {
  const app = u.app_metadata || {}
  const meta = u.user_metadata || {}
  const status = app.status || (u.banned_until && new Date(u.banned_until) > new Date() ? 'disabled' : 'active')
  const role = app.role === 'owner' ? 'owner' : (app.userRole || 'member')
  return {
    userId: u.id,
    handle: handleOf(u),
    displayName: meta.displayName || handleOf(u),
    avatarUrl: meta.avatarUrl || null,
    role: status === 'disabled' ? null : role,
    disabledRole: status === 'disabled' ? role : undefined,
    status,
    list: 'users',
    lastLoginAt: u.last_sign_in_at || null,
    joinedAt: u.created_at,
    requestedAt: u.created_at,
  }
}

async function allUsers() {
  const out = []
  for (let page = 1; page < 50; page += 1) {
    const { data, error } = await admin().auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw httpError(500, 'SERVER_ERROR', error.message)
    out.push(...data.users)
    if (data.users.length < 1000) break
  }
  return out
}

async function createAccount({ handle, password, displayName, role, status = 'active' }) {
  handle = String(handle || '').trim()
  if (!HANDLE_RE.test(handle)) throw httpError(400, 'BAD_REQUEST', 'Usernames are 3–30 characters — letters, numbers or underscores only')
  if (!password || String(password).length < 6) throw httpError(400, 'BAD_REQUEST', 'Choose a password with at least 6 characters')
  const owner = OWNER_HANDLE && handle.toLowerCase() === OWNER_HANDLE
  const userRole = role && ROLE_RE.test(role) && role !== 'owner' ? role : 'member'
  const { data, error } = await admin().auth.admin.createUser({
    email: handleToEmail(handle),
    password: String(password),
    email_confirm: true,
    user_metadata: { handle, displayName: displayName || handle },
    app_metadata: { handle, userRole, list: 'users', status, ...(owner ? { role: 'owner' } : {}) },
    ...(status === 'pending' ? { ban_duration: FOREVER } : {}),
  })
  if (error) {
    const msg = String(error.message || '').toLowerCase()
    if (msg.includes('already') || msg.includes('exists') || error.status === 422) {
      throw httpError(409, 'CONFLICT', 'That username is already taken')
    }
    throw httpError(400, 'BAD_REQUEST', error.message)
  }
  return data.user
}

async function updateApp(userId, patch, extra = {}) {
  const { data: got, error: e1 } = await admin().auth.admin.getUserById(userId)
  if (e1 || !got || !got.user) throw httpError(404, 'NOT_FOUND', 'No such person')
  const app = { ...(got.user.app_metadata || {}), ...patch }
  const { data, error } = await admin().auth.admin.updateUserById(userId, { app_metadata: app, ...extra })
  if (error) throw httpError(400, 'BAD_REQUEST', error.message)
  return data.user
}

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return
  try {
    const b = body(req)
    const action = b.action

    if (action === 'signUp') {
      rateLimit(`signup:${clientIp(req)}`, 10, 10 * 60_000)
      const cfg = await signupConfig()
      const ownerSignup = OWNER_HANDLE && String(b.handle || '').trim().toLowerCase() === OWNER_HANDLE
      if (cfg.signup === 'invite' && !ownerSignup) throw httpError(403, 'FORBIDDEN', 'New accounts are closed on this app (forbidden)')
      const pending = cfg.signup === 'approval' && !ownerSignup
      const role = Array.isArray(cfg.signupRoles) && cfg.signupRoles.includes(b.role) ? b.role : (cfg.defaultRole || 'member')
      const user = await createAccount({ handle: b.handle, password: b.password, displayName: b.displayName, role, status: pending ? 'pending' : 'active' })
      return send(res, 200, pending ? { pending: true } : { ok: true, userId: user.id })
    }

    // Everything below is the owner's.
    const me = await caller(req)
    if (!me) throw httpError(401, 'AUTH_REQUIRED', 'Sign in first')
    if (!isOwner(me)) throw httpError(403, 'FORBIDDEN', 'Only the app owner can manage people')

    switch (action) {
      case 'listMembers': {
        if (b.list === 'team') return send(res, 200, { members: [], hasMore: false, nextCursor: null })
        const users = await allUsers()
        const members = users
          .map(member)
          .filter((m) => m.status !== 'pending')
          .sort((a, b2) => String(a.joinedAt).localeCompare(String(b2.joinedAt)))
        return send(res, 200, { members, hasMore: false, nextCursor: null })
      }
      case 'listPending': {
        const users = await allUsers()
        return send(res, 200, { pending: users.map(member).filter((m) => m.status === 'pending') })
      }
      case 'setStatus': {
        const active = b.status === 'active'
        const u = await updateApp(b.userId, { status: active ? 'active' : 'disabled' }, { ban_duration: active ? 'none' : FOREVER })
        const m = member(u)
        return send(res, 200, { ok: true, status: m.status, role: m.role, disabledRole: m.disabledRole })
      }
      case 'deleteMember': {
        if (b.userId === me.id) throw httpError(400, 'BAD_REQUEST', 'You cannot delete your own account here')
        const { error } = await admin().auth.admin.deleteUser(b.userId)
        if (error) throw httpError(400, 'BAD_REQUEST', error.message)
        return send(res, 200, { ok: true })
      }
      case 'resetPassword': {
        const pw = b.newPassword && String(b.newPassword).length >= 6 ? String(b.newPassword) : tempPassword()
        const u = await updateApp(b.userId, { status: 'active' }, { password: pw, ban_duration: 'none' })
        return send(res, 200, { ok: true, role: member(u).role, ...(b.newPassword ? {} : { tempPassword: pw }) })
      }
      case 'setRole': {
        const role = String(b.role || '')
        if (!ROLE_RE.test(role) || role === 'owner') throw httpError(400, 'BAD_REQUEST', 'That role name is not allowed')
        await updateApp(b.userId, { userRole: role })
        return send(res, 200, { ok: true, role })
      }
      case 'createMember': {
        const pw = b.password || tempPassword()
        const u = await createAccount({ handle: b.handle, password: pw, displayName: b.displayName, role: b.role })
        return send(res, 200, { ok: true, userId: u.id, handle: handleOf(u), role: b.role || 'member', ...(b.password ? {} : { tempPassword: pw }) })
      }
      case 'bulkCreateMembers': {
        const rows = Array.isArray(b.rows) ? b.rows.slice(0, 100) : []
        const results = []
        const seen = new Set()
        for (const r of rows) {
          const handle = String((r && r.handle) || '').trim()
          if (!handle || seen.has(handle.toLowerCase())) { results.push({ handle, ok: false, reason: 'duplicate' }); continue }
          seen.add(handle.toLowerCase())
          const pw = tempPassword()
          try {
            await createAccount({ handle, password: pw, displayName: r.displayName, role: r.role })
            results.push({ handle, ok: true, role: r.role || 'member', tempPassword: pw })
          } catch (e) {
            results.push({ handle, ok: false, reason: e.code === 'CONFLICT' ? 'exists' : e.message })
          }
        }
        return send(res, 200, { created: results.filter((r) => r.ok).length, results })
      }
      default:
        throw httpError(400, 'BAD_REQUEST', `Unknown action: ${action}`)
    }
  } catch (err) {
    fail(res, err)
  }
}
