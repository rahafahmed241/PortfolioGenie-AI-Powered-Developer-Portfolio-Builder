#!/usr/bin/env node
/**
 * Moves everything from the Whacka download into Supabase — run it ONCE, from the
 * project folder, after supabase/schema.sql has been run:
 *
 *   npm run import-data -- "C:\path\to\PortfolioGenie-whacka-export"
 *
 * It reads .env (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OWNER_HANDLE) and:
 *   1. creates every person from people/users.csv with the SAME user id as on Whacka,
 *      a username, and a new temporary password (Whacka did not export passwords),
 *   2. makes OWNER_HANDLE the app owner (creates that account if it is new),
 *   3. uploads every file from files/ to the `app-files` bucket,
 *   4. copies every record from data/*.json, with file links pointing to the new storage.
 * The new passwords are written to new-passwords.csv next to this project — hand each
 * person theirs; the owner can also reset any password from Dashboard → Manage people.
 * Safe to run again: people that already exist and files already uploaded are skipped.
 */
import fs from 'node:fs'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

// ── settings ──
function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv(path.resolve('.env'))

const EXPORT_DIR = path.resolve(process.argv[2] || '')
const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const OWNER_HANDLE = String(process.env.OWNER_HANDLE || '').trim()
const DOMAIN = process.env.USER_EMAIL_DOMAIN || process.env.VITE_USER_EMAIL_DOMAIN || 'users.portfoliogenie.app'
const BUCKET = 'app-files'
const OLD_STORAGE = 'https://api.whacka.app/storage/v1/object/public/'
const NEW_STORAGE = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/whacka/`

function die(msg) { console.error(`\n✗ ${msg}\n`); process.exit(1) }
if (!process.argv[2] || !fs.existsSync(path.join(EXPORT_DIR, 'data'))) die('Give the Whacka download folder, e.g.  npm run import-data -- "C:\\Users\\me\\Desktop\\PortfolioGenie-whacka-export"')
if (!SUPABASE_URL || !SERVICE_KEY) die('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be in .env')
if (!OWNER_HANDLE) die('OWNER_HANDLE must be in .env (the username that owns the app)')

const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })

// ── helpers ──
function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '')
  const rows = []
  let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1 } else if (c === '"') q = false; else cell += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i += 1; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const [head, ...rest] = rows.filter((r) => r.some((x) => x !== ''))
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])))
}

const tempPassword = () => `${randomBytes(6).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)}7a`
const cleanHandle = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30)

function rewriteUrls(value) {
  if (typeof value === 'string') return value.split(OLD_STORAGE).join(NEW_STORAGE)
  if (Array.isArray(value)) return value.map(rewriteUrls)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewriteUrls(v)]))
  return value
}

const contentTypes = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', pdf: 'application/pdf' }

async function listAllUsers() {
  const out = []
  for (let page = 1; page < 50; page += 1) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) die(`Could not list users: ${error.message}`)
    out.push(...data.users)
    if (data.users.length < 1000) break
  }
  return out
}

// ── 1 + 2. people ──
async function importPeople() {
  console.log('\n1) People')
  const people = parseCsv(fs.readFileSync(path.join(EXPORT_DIR, 'people', 'users.csv'), 'utf8'))
  const existing = await listAllUsers()
  const byId = new Map(existing.map((u) => [u.id, u]))
  const taken = new Set(existing.map((u) => (u.email || '').split('@')[0]))
  const passwords = []

  for (const p of people) {
    if (!p.user_id) continue
    let handle = cleanHandle(p.login) || cleanHandle((p.email || '').split('@')[0]) || cleanHandle(p.name)
    if (handle.length < 3) handle = `user_${p.user_id.slice(0, 6)}`
    const isOwner = handle.toLowerCase() === OWNER_HANDLE.toLowerCase()
    const already = byId.get(p.user_id)
    if (already) {
      if (isOwner && already.app_metadata?.role !== 'owner') {
        await sb.auth.admin.updateUserById(already.id, { app_metadata: { ...already.app_metadata, role: 'owner' } })
        console.log(`   • ${handle}: already here — made owner`)
      } else console.log(`   • ${handle}: already here — skipped`)
      continue
    }
    while (taken.has(handle)) handle = `${handle.slice(0, 26)}_${Math.floor(Math.random() * 90 + 10)}`
    taken.add(handle)
    const password = tempPassword()
    const { error } = await sb.auth.admin.createUser({
      id: p.user_id,
      email: `${handle}@${DOMAIN}`,
      password,
      email_confirm: true,
      user_metadata: { handle, displayName: p.name || handle, ...(p.email ? { contactEmail: p.email } : {}) },
      app_metadata: { handle, userRole: p.role || 'member', list: 'users', status: 'active', ...(isOwner ? { role: 'owner' } : {}) },
    })
    if (error) { console.log(`   ✗ ${handle}: ${error.message}`); continue }
    passwords.push({ handle, password, name: p.name, email: p.email, owner: isOwner })
    console.log(`   ✓ ${handle}${isOwner ? '  (app owner)' : ''}`)
  }

  // The owner may be a new account (Whacka's owner signed in with a Whacka ID, not a username).
  const all = await listAllUsers()
  const ownerUser = all.find((u) => (u.app_metadata?.handle || '').toLowerCase() === OWNER_HANDLE.toLowerCase())
  if (!ownerUser) {
    const handle = cleanHandle(OWNER_HANDLE)
    const password = tempPassword()
    const { error } = await sb.auth.admin.createUser({
      email: `${handle}@${DOMAIN}`,
      password,
      email_confirm: true,
      user_metadata: { handle, displayName: handle },
      app_metadata: { handle, userRole: 'member', list: 'users', status: 'active', role: 'owner' },
    })
    if (error) console.log(`   ✗ owner ${handle}: ${error.message}`)
    else { passwords.push({ handle, password, name: handle, email: '', owner: true }); console.log(`   ✓ ${handle}  (new app owner account)`) }
  } else if (ownerUser.app_metadata?.role !== 'owner') {
    await sb.auth.admin.updateUserById(ownerUser.id, { app_metadata: { ...ownerUser.app_metadata, role: 'owner' } })
    console.log(`   ✓ ${OWNER_HANDLE} is the app owner`)
  }

  if (passwords.length) {
    const file = path.resolve('new-passwords.csv')
    const lines = ['username,temporary_password,name,email,owner', ...passwords.map((x) => [x.handle, x.password, x.name, x.email, x.owner ? 'yes' : ''].map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(','))]
    fs.writeFileSync(file, `${lines.join('\n')}\n`)
    console.log(`   → new passwords saved in ${file}`)
  }
}

// ── 3. files ──
async function importFiles() {
  console.log('\n2) Files')
  const indexFile = path.join(EXPORT_DIR, 'files', 'index.csv')
  if (!fs.existsSync(indexFile)) { console.log('   (no files)'); return }
  const rows = parseCsv(fs.readFileSync(indexFile, 'utf8'))
  let done = 0, skipped = 0
  for (const r of rows) {
    const local = path.join(EXPORT_DIR, ...r.path_in_zip.split('/'))
    if (!fs.existsSync(local)) { console.log(`   ✗ missing in the download: ${r.path_in_zip}`); continue }
    const dest = `whacka/${r.bucket}/${r.storage_path}`
    const ext = local.split('.').pop().toLowerCase()
    const { error } = await sb.storage.from(BUCKET).upload(dest, fs.readFileSync(local), {
      contentType: r.content_type || contentTypes[ext] || 'application/octet-stream',
      upsert: false,
    })
    if (error && !/exists|duplicate/i.test(error.message)) console.log(`   ✗ ${r.name}: ${error.message}`)
    else if (error) skipped += 1
    else done += 1
  }
  console.log(`   ✓ ${done} uploaded${skipped ? `, ${skipped} already there` : ''}`)
}

// ── 4. records ──
async function importRecords() {
  console.log('\n3) Records')
  const index = parseCsv(fs.readFileSync(path.join(EXPORT_DIR, 'data', 'index.csv'), 'utf8'))
  for (const c of index) {
    const rows = JSON.parse(fs.readFileSync(path.join(EXPORT_DIR, ...c.file.split('/')), 'utf8'))
    const out = rows.map((r) => {
      const data = rewriteUrls(r.data || {})
      const shared = !!r.visibility || !r.ownerId
      return {
        collection: c.collection,
        id: r.id,
        shared,
        owner_id: r.ownerId || data._createdBy || null,
        visible_to: shared ? (r.visibility || 'public') : null,
        group_id: r.groupId || null,
        data,
        created_at: r.createdAt,
        updated_at: r.updatedAt || r.createdAt,
      }
    })
    const { error } = await sb.from('records').upsert(out, { onConflict: 'collection,shared,id' })
    if (error) console.log(`   ✗ ${c.collection}: ${error.message}`)
    else console.log(`   ✓ ${c.collection}: ${out.length}`)
  }
  const left = JSON.stringify(await sb.from('records').select('data')).match(/whacka\.app/g)
  if (left) console.log(`   ! ${left.length} link(s) still point at whacka.app — they are not files from the download`)
}

console.log(`PortfolioGenie import\n  from: ${EXPORT_DIR}\n  to:   ${SUPABASE_URL}\n  owner: ${OWNER_HANDLE}`)
await importPeople()
await importFiles()
await importRecords()
console.log('\nDone ✓\n')
