// Shared helpers for the app's server functions (Vercel). Files whose name starts
// with "_" are not routes. The service-role key never leaves the server.
import { createClient } from '@supabase/supabase-js'

export const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
export const FILES_BUCKET = 'app-files'
export const USER_EMAIL_DOMAIN = process.env.USER_EMAIL_DOMAIN || process.env.VITE_USER_EMAIL_DOMAIN || 'users.portfoliogenie.app'

let _admin = null
export function admin() {
  if (!SUPABASE_URL || !SERVICE_KEY) {
    throw httpError(500, 'SERVER_NOT_CONFIGURED', 'The server is missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY')
  }
  if (!_admin) {
    _admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  }
  return _admin
}

export function httpError(status, code, message) {
  const e = new Error(message)
  e.status = status
  e.code = code
  return e
}

export function send(res, status, body) {
  res.status(status)
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

export function fail(res, err) {
  const status = (err && err.status) || 500
  if (status >= 500) console.error('[api]', err)
  send(res, status, { error: (err && err.message) || 'Server error', code: (err && err.code) || 'SERVER_ERROR' })
}

export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body
  try { return JSON.parse(req.body || '{}') } catch { return {} }
}

/** The signed-in caller (Supabase user), or null for a visitor. */
export async function caller(req) {
  const h = req.headers.authorization || req.headers.Authorization || ''
  const token = h.startsWith('Bearer ') ? h.slice(7) : ''
  if (!token) return null
  const { data, error } = await admin().auth.getUser(token)
  if (error || !data || !data.user) return null
  return data.user
}

export function isOwner(user) {
  return !!user && user.app_metadata && user.app_metadata.role === 'owner'
}

export function handleOf(user) {
  if (!user) return ''
  return (user.app_metadata && user.app_metadata.handle) || (user.email || '').split('@')[0]
}

export function handleToEmail(handle) {
  return `${String(handle || '').trim().toLowerCase()}@${USER_EMAIL_DOMAIN}`
}

export function onlyPost(req, res) {
  if (req.method === 'OPTIONS') { res.status(204).end(); return false }
  if (req.method !== 'POST') { send(res, 405, { error: 'Use POST', code: 'METHOD_NOT_ALLOWED' }); return false }
  return true
}

/** Public URL of a file in the app's bucket. */
export function publicUrl(path) {
  return admin().storage.from(FILES_BUCKET).getPublicUrl(path).data.publicUrl
}

/** Is this URL one of our own stored files? (the AI only reads those) */
export function isOwnFileUrl(url) {
  try {
    const u = new URL(url)
    const base = new URL(SUPABASE_URL)
    return u.host === base.host && u.pathname.startsWith(`/storage/v1/object/public/${FILES_BUCKET}/`)
  } catch {
    return false
  }
}

/** Tiny per-instance rate limit (protects the AI key from a runaway loop). */
const hits = new Map()
export function rateLimit(key, max, windowMs) {
  const now = Date.now()
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs)
  if (list.length >= max) throw httpError(429, 'RATE_LIMITED', 'Too many requests — wait a minute and try again')
  list.push(now)
  hits.set(key, list)
  if (hits.size > 5000) hits.clear()
}

export function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
}
