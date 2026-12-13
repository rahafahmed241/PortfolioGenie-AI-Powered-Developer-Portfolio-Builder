/**
 * Session continuity — PortfolioGenie's "Remember me" behaviour.
 *
 * The platform account session is always stored by the platform itself (it never
 * touches a password — only an opaque token). This module adds the *choice*:
 *
 *   Remember me ON  → the session survives closing the browser, until Sign out.
 *   Remember me OFF → the session is ended when this browser session ends, which
 *                     this module detects at the next launch and enforces with
 *                     auth.signOut() (the token is destroyed, not just hidden).
 *
 * Detection: sessionStorage marks the current browser session ('1' while the tab
 * group is alive). A launch that finds no marker is either a brand-new browser
 * session or another tab opened later in the same one — the last-activity
 * timestamp tells those apart (a gap under CONTINUITY_MS counts as still open).
 */

const REMEMBER_KEY = 'pg:remember'
const SESSION_KEY = 'pg:browser-session'
const LAST_SEEN_KEY = 'pg:last-seen'

/** A gap in activity longer than this is treated as a new browser session. */
const CONTINUITY_MS = 20 * 60 * 1000

function lsGet(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
function lsSet(key, value) {
  try { localStorage.setItem(key, value) } catch {}
}
function ssGet(key) {
  try { return sessionStorage.getItem(key) } catch { return null }
}
function ssSet(key, value) {
  try { sessionStorage.setItem(key, value) } catch {}
}

/** The person's stored choice. Defaults to remembering (checked). */
export function rememberEnabled() {
  return lsGet(REMEMBER_KEY) !== '0'
}

/** Persist the choice. Only a preference — no credential is written here. */
export function setRemember(on) {
  lsSet(REMEMBER_KEY, on ? '1' : '0')
}

/**
 * True when this launch is the first one of a NEW browser session and the person
 * asked not to be remembered. Call before beginPageSession().
 */
export function shouldEndSessionOnLaunch(now = Date.now()) {
  if (lsGet(REMEMBER_KEY) !== '0') return false   // remembered → keep the session
  if (ssGet(SESSION_KEY)) return false            // same tab, just a reload
  const last = Number(lsGet(LAST_SEEN_KEY) || 0)
  if (last && now - last < CONTINUITY_MS) return false // another tab, browser still open
  return true
}

/** Mark this browser session and record activity, so the next launch can decide. */
export function beginPageSession(now = Date.now()) {
  ssSet(SESSION_KEY, '1')
  lsSet(LAST_SEEN_KEY, String(now))
}

/** Refresh the activity timestamp (called on visibility changes). */
export function touchPageSession(now = Date.now()) {
  ssSet(SESSION_KEY, '1')
  lsSet(LAST_SEEN_KEY, String(now))
}
