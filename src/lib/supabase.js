/**
 * The one Supabase client of the app (data, sign-in, files, live updates).
 * Settings come from .env (locally) or the Vercel project's Environment Variables.
 */
import { createClient } from '@supabase/supabase-js'

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('[supabase] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing — see .env.example')
}

// Where the session is kept in the browser. auth.js reads it synchronously at load,
// so auth.getCurrentUser() is right on the very first render.
export const AUTH_STORAGE_KEY = 'portfoliogenie-auth'

export const supabase = createClient(SUPABASE_URL || 'http://localhost', SUPABASE_ANON_KEY || 'missing', {
  auth: {
    storageKey: AUTH_STORAGE_KEY,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
})

export const FILES_BUCKET = 'app-files'

// Usernames sign in through Supabase's email + password, so each username maps to
// an internal address. No mail is ever sent to it.
const USER_EMAIL_DOMAIN = import.meta.env.VITE_USER_EMAIL_DOMAIN || 'users.portfoliogenie.app'
export function handleToEmail(handle) {
  return `${String(handle || '').trim().toLowerCase()}@${USER_EMAIL_DOMAIN}`
}

/** The signed-in person's access token, or null. */
export async function accessToken() {
  try {
    const { data } = await supabase.auth.getSession()
    return data?.session?.access_token || null
  } catch {
    return null
  }
}

/** fetch() to one of the app's own /api functions, with the session attached. */
export async function apiFetch(path, body, { method = 'POST', timeoutMs = 120_000 } = {}) {
  const token = await accessToken()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  let res
  try {
    res = await fetch(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: method === 'GET' ? undefined : JSON.stringify(body || {}),
      signal: ctrl.signal,
    })
  } catch (e) {
    const err = new Error(e?.name === 'AbortError' ? 'The request timed out' : 'Network error — failed to fetch')
    err.code = e?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK'
    throw err
  } finally {
    clearTimeout(timer)
  }
  let json = null
  try { json = await res.json() } catch { json = null }
  if (!res.ok) {
    const err = new Error((json && (json.error || json.message)) || `Request failed (${res.status})`)
    err.status = res.status
    err.code = (json && json.code) || statusCode(res.status)
    err.body = json
    throw err
  }
  return json || {}
}

export function statusCode(status) {
  if (status === 400) return 'BAD_REQUEST'
  if (status === 401) return 'AUTH_REQUIRED'
  if (status === 403) return 'FORBIDDEN'
  if (status === 404) return 'NOT_FOUND'
  if (status === 409) return 'CONFLICT'
  if (status === 413) return 'PAYLOAD_TOO_LARGE'
  if (status === 429) return 'RATE_LIMITED'
  if (status >= 500) return 'SERVER_ERROR'
  return 'ERROR'
}

/** Turn a Supabase error into the SDK's error shape (.message, .status, .code). */
export function toSdkError(error, fallback = 'Request failed') {
  if (!error) return new Error(fallback)
  if (error instanceof Error && error.code && error.status) return error
  const err = new Error(error.message || fallback)
  const status = Number(error.status) || (error.code === '42501' ? 403 : error.code === 'PGRST116' ? 404 : 400)
  err.status = status
  err.code = error.code === '42501' ? 'RULE_DENIED' : statusCode(status)
  err.body = error
  return err
}
