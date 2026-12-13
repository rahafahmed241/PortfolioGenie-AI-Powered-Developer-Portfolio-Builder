/**
 * Account-creation setup.
 *
 * Creating an account is refused ("forbidden") unless three things are true, and only
 * the app owner can make them true:
 *   1. the app has a users list to land in (made on the owner's first call),
 *   2. that list accepts sign-ups ('anyone' or 'approval', not the 'invite' default), and
 *   3. at least one USER ROLE is declared, because a sign-up lands on a role.
 *
 * (3) was missing: sign-ups were opened with no role declared, so there was nothing for a
 * new account to land on and the create was refused — the exact "forbidden" the owner saw
 * with an email, username and password filled in.
 *
 * All of it is applied by the owner's own session, automatically, the first time the owner
 * signs in anywhere inside the app.
 */
import { team } from '../lib/team'

/**
 * The roles of the app's USERS list — the people who build portfolios.
 * A users role never manages anything: a person sees and edits only their own work.
 * Declared here so the sign-up form, the people panel and the server all agree.
 */
export const USER_ROLES = [{ name: 'member', label: 'Portfolio owner' }]
export const DEFAULT_USER_ROLE = 'member'
const SIGNUP_ROLES = USER_ROLES.map((r) => r.name)

/**
 * Read the sign-up setting as the server has it.
 * Resolves { mode, roles, usersList } or null when the read itself failed (in which case
 * we say nothing rather than name the wrong cause).
 */
export async function readSignupConfig() {
  try {
    const cfg = await team.config()
    const signup = (cfg && cfg.signup) || {}
    return {
      mode: typeof signup.signup === 'string' ? signup.signup : 'invite',
      roles: Array.isArray(signup.signupRoles) ? signup.signupRoles : [],
      usersList: !!(cfg && cfg.usersList),
    }
  } catch {
    return null
  }
}

/** Read who may create an account: 'invite' (closed) | 'approval' | 'anyone' | null (unknown). */
export async function readSignupMode() {
  const c = await readSignupConfig()
  return c ? c.mode : null
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Owner-only. Makes the users list exist, declares the users role, then opens sign-ups.
 * Resolves { ok, mode, roles, usersList } and never throws, so callers can report the truth.
 *
 * It is careful not to undo a choice the owner made in the people panel:
 *  - a mode the owner already picked is kept as it is (only missing roles are backfilled),
 *  - force: false (the automatic path) never flips 'invite' → 'anyone' against a later
 *    owner choice, because it sends `keep: true` ("starting setting").
 *  - force: true (the owner pressing "Open sign-ups" themselves) sets 'anyone' outright.
 */
export async function openSignupsAsOwner({ force = false } = {}) {
  // 1. The users list. A failure here must NOT stop step 2 (setSignup may create it
  //    itself), so it is caught on its own.
  try {
    await team.usersGroupId()
  } catch { /* keep going */ }

  const before = await readSignupConfig()
  const declared = !!before && before.roles.length > 0
  const open = !!before && (before.mode === 'anyone' || before.mode === 'approval')

  // Already open AND a role declared → nothing to do (unless the owner forced it, which
  // is how they recover from a mode they can't explain).
  if (open && declared && !force) {
    return { ok: true, mode: before.mode, roles: before.roles, usersList: before.usersList }
  }

  // The mode the owner already chose, or 'anyone' when nobody has chosen yet / on force.
  const targetMode = force ? 'anyone' : open ? before.mode : 'anyone'
  // When sign-ups are ALREADY open we are only backfilling the missing role, so this must
  // be an outright write (keep would be a no-op against the existing choice).
  const keep = !force && !open

  const payload = {
    signup: targetMode,
    signupRoles: SIGNUP_ROLES,
    defaultRole: DEFAULT_USER_ROLE,
  }

  // One retry: a Google/Apple return can land this a beat before the restored session is
  // accepted by the server.
  let lastError = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await team.setSignup(keep ? { ...payload, keep: true } : payload)
      lastError = null
      break
    } catch (err) {
      lastError = err
      if (attempt === 0) await wait(600)
    }
  }

  const after = await readSignupConfig()
  const mode = after ? after.mode : null
  const roles = after ? after.roles : []
  const ok = mode !== null && mode !== 'invite' && roles.length > 0
  return { ok, mode, roles, usersList: after ? after.usersList : false, error: ok ? null : lastError }
}
