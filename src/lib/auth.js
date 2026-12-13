/**
 * Auth helper — same API the app used on Whacka, now backed by Supabase Auth.
 *
 *   auth.getCurrentUser()  -> { id, email, displayName, avatarUrl, handle, role } | null
 *   auth.isAuthenticated() -> boolean
 *   auth.onAuthChange(fn)  -> unsubscribe   (fires at once, then on every change)
 *   auth.isAppOwner()      -> boolean       (app_metadata.role === 'owner')
 *   auth.signOut()
 *   auth.signIn()          -> sends the person to the app's own log-in screen
 *
 * People sign in with a username + password (team.login / team.signUp).
 */
import { supabase, AUTH_STORAGE_KEY } from './supabase'

const listeners = new Set()

function shapeUser(u) {
  if (!u) return null
  const meta = u.user_metadata || {}
  const app = u.app_metadata || {}
  const handle = app.handle || meta.handle || (u.email ? u.email.split('@')[0] : '')
  return {
    id: u.id,
    email: meta.contactEmail || null,
    displayName: meta.displayName || handle || 'Account',
    avatarUrl: meta.avatarUrl || null,
    handle,
    role: app.role === 'owner' ? 'owner' : (app.userRole || 'member'),
  }
}

function readStoredSession() {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const s = JSON.parse(raw)
    const session = s && s.currentSession ? s.currentSession : s
    if (!session || !session.user || !session.access_token) return null
    return session
  } catch {
    return null
  }
}

let session = typeof window !== 'undefined' ? readStoredSession() : null
let rawUser = session ? session.user : null
let currentUser = shapeUser(rawUser)

function notify() {
  for (const fn of listeners) {
    try { fn(currentUser) } catch (err) { console.error('[auth] Listener error:', err) }
  }
}

/** Called by team.js right after a sign-in, so screens update at once. */
export function adoptSession(newSession) {
  const prevId = currentUser && currentUser.id
  session = newSession || null
  rawUser = session ? session.user : null
  currentUser = shapeUser(rawUser)
  if ((currentUser && currentUser.id) !== prevId) notify()
  else if (currentUser) notify()
}

supabase.auth.onAuthStateChange((event, newSession) => {
  const prevId = currentUser && currentUser.id
  const prevRole = currentUser && currentUser.role
  session = newSession || null
  rawUser = session ? session.user : null
  currentUser = shapeUser(rawUser)
  const nowId = currentUser && currentUser.id
  if (prevId !== nowId || prevRole !== (currentUser && currentUser.role) || event === 'USER_UPDATED') notify()
})

export const auth = {
  /**
   * Whacka opened its own account window here. The app now has one kind of account
   * (username + password), so this sends the person to the app's log-in screen.
   * Resolves with the signed-in user, or null.
   */
  async signIn() {
    if (currentUser) return currentUser
    try {
      if (!window.location.hash.startsWith('#/signin')) window.location.hash = '#/signin'
    } catch { /* ignore */ }
    return null
  },

  signOut() {
    const had = !!currentUser
    session = null
    rawUser = null
    currentUser = null
    try { window.localStorage.removeItem(AUTH_STORAGE_KEY) } catch { /* ignore */ }
    supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    if (had) notify()
  },

  getCurrentUser() {
    return currentUser
  },

  isAuthenticated() {
    return currentUser !== null && !!session
  },

  onAuthChange(callback) {
    listeners.add(callback)
    try { callback(currentUser) } catch (err) {
      console.error('[auth] onAuthChange initial callback error:', err)
    }
    return () => listeners.delete(callback)
  },

  isAppOwner() {
    return !!currentUser && currentUser.role === 'owner'
  },

  getToken() {
    return session ? session.access_token : null
  },
}
