/**
 * Accounts (username + password) — same API the app used on Whacka's Teams helper,
 * now on Supabase Auth. Sign-in runs in the browser; everything that needs admin
 * rights (creating accounts, listing people, resetting passwords) runs in the
 * app's own server function, /api/team, which checks that the caller is the owner.
 */
import { supabase, handleToEmail, apiFetch, toSdkError } from './supabase'
import { auth, adoptSession } from './auth'

async function teamAction(action, params = {}) {
  return apiFetch('/api/team', { action, ...params })
}

function signInError(error) {
  const msg = String((error && error.message) || '').toLowerCase()
  if (msg.includes('invalid login') || msg.includes('invalid credentials')) {
    const err = new Error('Wrong username or password')
    err.status = 401
    err.code = 'INVALID_CREDENTIALS'
    return err
  }
  if (msg.includes('banned') || msg.includes('disabled')) {
    const err = new Error('This account is disabled')
    err.status = 403
    err.code = 'FORBIDDEN'
    return err
  }
  return toSdkError(error, 'Could not sign in')
}

async function passwordSignIn(handle, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: handleToEmail(handle), password })
  if (error) throw signInError(error)
  adoptSession(data.session)
  const user = auth.getCurrentUser()
  return { user, role: user ? user.role : null, list: 'users' }
}

export const team = {
  async login({ handle, password } = {}) {
    return passwordSignIn(handle, password)
  },

  async signUp({ handle, password, displayName, role } = {}) {
    const data = await teamAction('signUp', { handle, password, displayName, role })
    if (data.pending) return { pending: true }
    return passwordSignIn(handle, password)
  },

  async requestAccess({ handle, password, displayName } = {}) {
    const data = await teamAction('signUp', { handle, password, displayName })
    return { ok: true, pending: !!data.pending }
  },

  logout() { auth.signOut() },

  async signIn() { return auth.signIn() },

  async changePassword(currentPassword, newPassword) {
    const me = auth.getCurrentUser()
    if (!me) throw Object.assign(new Error('Sign in first'), { status: 401, code: 'AUTH_REQUIRED' })
    const { error: e1 } = await supabase.auth.signInWithPassword({ email: handleToEmail(me.handle), password: currentPassword })
    if (e1) throw signInError(e1)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw toSdkError(error, 'Could not change the password')
    return { ok: true }
  },

  // ── settings ──
  async config() {
    const { data } = await supabase.from('app_config').select('value').eq('key', 'signup').maybeSingle()
    const signup = (data && data.value) || { signup: 'anyone', signupRoles: ['member'], defaultRole: 'member' }
    return {
      selfSignup: false,
      loginConfig: { pin: false, memberPicker: false, loginName: 'username' },
      signup,
      usersList: true,
      lists: true,
    }
  },

  async setSignup({ signup, signupRoles, defaultRole, keep } = {}) {
    if (!auth.isAppOwner()) throw Object.assign(new Error('Only the app owner can change sign-ups'), { status: 403, code: 'FORBIDDEN' })
    if (keep) {
      const { data } = await supabase.from('app_config').select('value').eq('key', 'signup').maybeSingle()
      if (data && data.value && data.value.chosen) return { ok: true, kept: true }
    }
    const value = {
      signup: signup || 'anyone',
      signupRoles: Array.isArray(signupRoles) && signupRoles.length ? signupRoles : ['member'],
      defaultRole: defaultRole || 'member',
      chosen: !keep,
    }
    const { error } = await supabase.from('app_config').upsert({ key: 'signup', value })
    if (error) throw toSdkError(error, 'Could not save the setting')
    return { ok: true }
  },

  async setSelfSignup(enabled) {
    return team.setSignup({ signup: enabled ? 'approval' : 'invite' })
  },

  async setLoginConfig() { return { ok: true } },
  async loginRoster() { return { members: null, tooMany: false } },

  // ── lists and groups (one users list; the owner manages it) ──
  async usersGroupId() { return 'users' },
  async groupId() { return 'team' },
  async canManage() { return auth.isAppOwner() },
  async seatUsage() { return { used: 0, limit: null } },

  async currentMember() {
    const me = auth.getCurrentUser()
    if (!me) return null
    return { userId: me.id, handle: me.handle, role: me.role, status: 'active', displayName: me.displayName, avatarUrl: me.avatarUrl }
  },

  async getUsersPowers() { return {} },
  async setUsersPowers() { return { ok: true } },
  async getRoleAccess() { return [] },
  async setRoleAccess() { return { ok: true } },
  async getRolePowers() { return { adminRoles: [], powers: {}, codePowers: {} } },
  async setRolePowers() { return { ok: true } },
  async syncRoles() { return { ok: true } },

  // ── people (owner only — /api/team checks) ──
  async listMembers({ list } = {}) {
    const data = await teamAction('listMembers', { list })
    return data.members || []
  },
  async listMembersPage({ list } = {}) {
    const data = await teamAction('listMembers', { list })
    return { members: data.members || [], hasMore: false, nextCursor: null }
  },
  async listPending() {
    if (!auth.isAppOwner()) return []
    const data = await teamAction('listPending')
    return data.pending || []
  },
  async approveMember(userId) { return teamAction('setStatus', { userId, status: 'active' }) },
  async rejectMember(userId) { return teamAction('deleteMember', { userId }) },
  async rejectAllPending() { return { rejected: 0 } },
  async createMember({ handle, password, role, displayName, list } = {}) {
    return teamAction('createMember', { handle, password, role, displayName, list })
  },
  async bulkCreateMembers(rows, { list } = {}) {
    return teamAction('bulkCreateMembers', { rows, list })
  },
  async setRole(userId, role) { return teamAction('setRole', { userId, role }) },
  async moveToList(userId, list, role) { return teamAction('setRole', { userId, role: role || 'member' }) },
  async disableMember(userId) { return teamAction('setStatus', { userId, status: 'disabled' }) },
  async enableMember(userId) { return teamAction('setStatus', { userId, status: 'active' }) },
  async deleteMember(userId) { return teamAction('deleteMember', { userId }) },
  async resetPassword(userId, newPassword) { return teamAction('resetPassword', { userId, newPassword }) },

  // ── invite links: not offered on this server (accounts are created directly) ──
  async listInvites() { return [] },
  async listInvitesPage() { return { invites: [], hasMore: false, nextCursor: null } },
  async createInvite() {
    throw Object.assign(new Error('Invite links are not available — use “Add” to create the login directly.'), { status: 400, code: 'BAD_REQUEST' })
  },
  async revokeInvite() { return { ok: true } },
  async inviteInfo() { return { valid: false } },
  async acceptInvite() {
    throw Object.assign(new Error('Invite links are not available on this server.'), { status: 400, code: 'BAD_REQUEST' })
  },

  async openAdmin(options) {
    const { openTeamAdmin } = await import('../components/TeamAdmin.jsx')
    const roles = Array.isArray(options?.roles) ? options.roles : undefined
    const userRoles = Array.isArray(options?.userRoles) ? options.userRoles : undefined
    const labels = options?.labels && typeof options.labels === 'object' ? options.labels : undefined
    return openTeamAdmin({ roles, userRoles, labels })
  },
}
