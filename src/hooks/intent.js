/**
 * "Where was I going?"
 *
 * A signed-out visitor who taps Start building / Use This Template / Fix It For Me
 * is sent to the account screen with their destination attached. Google and Apple
 * sign-in reload the whole page, which can drop the hash's query string, so the
 * destination is also kept in localStorage and read back after the reload.
 */

export const PENDING_KEY = 'pg:next-destination'

/** Only in-app paths are ever accepted — never an external URL. */
export function safePath(path, fallback = '/build') {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : fallback
}

export function rememberDestination(path) {
  try {
    if (path) localStorage.setItem(PENDING_KEY, safePath(path))
  } catch {}
}

export function readDestination() {
  try {
    return localStorage.getItem(PENDING_KEY) || ''
  } catch {
    return ''
  }
}

export function clearDestination() {
  try {
    localStorage.removeItem(PENDING_KEY)
  } catch {}
}

export function signInPath(next = '/build') {
  return `/signin?next=${encodeURIComponent(safePath(next))}`
}
