import { useEffect, useState } from 'react'
import { ShieldCheck, UserPlus, Users2 } from 'lucide-react'
import { Button, useToast } from './ui'
import { auth } from '../lib/auth'
import { team } from '../lib/team'
import { DEFAULT_USER_ROLE, USER_ROLES, openSignupsAsOwner, readSignupConfig } from '../hooks/ownerSetup'

/**
 * The app owner's own controls — shown only to the person who owns this app.
 * Two jobs: open sign-ups (otherwise every account creation is refused with
 * "forbidden") and reach the people panel where passwords are reset and logins
 * are created by hand.
 */
export default function OwnerAccountCard() {
  const toast = useToast()
  const [owner, setOwner] = useState(() => auth.isAppOwner())
  const [mode, setMode] = useState(null) // 'invite' | 'approval' | 'anyone' | null
  const [roles, setRoles] = useState([])
  const [busy, setBusy] = useState(false)

  useEffect(() => auth.onAuthChange(() => setOwner(auth.isAppOwner())), [])

  useEffect(() => {
    if (!owner) { setMode(null); return }
    let alive = true
    // Starting setting only (keep): applied while the owner has chosen nothing yet,
    // so their later choice in the people panel is never overwritten.
    openSignupsAsOwner()
      .then((res) => { if (alive) { setMode(res.mode); setRoles(res.roles || []) } })
      .catch(() => { if (alive) setMode(null) })
    return () => { alive = false }
  }, [owner])

  if (!owner) return null

  const open = mode === 'anyone' || mode === 'approval'

  async function toggleSignup() {
    setBusy(true)
    try {
      // The users role must travel with the mode: a sign-up lands on a role, and without
      // one the server refuses the create with "forbidden".
      const rolePayload = { signupRoles: USER_ROLES.map((r) => r.name), defaultRole: DEFAULT_USER_ROLE }
      await team.setSignup(open ? { signup: 'invite', ...rolePayload } : { signup: 'anyone', ...rolePayload })
      const fresh = await readSignupConfig()
      setMode(fresh ? fresh.mode : null)
      setRoles(fresh ? fresh.roles : [])
      toast(open ? 'Sign-ups closed — you create logins in the people panel' : 'Sign-ups open — anyone can create an account', 'success')
    } catch {
      toast('Could not change the sign-up setting. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className="rounded-2xl p-4 md:p-5 mb-6 flex flex-col sm:flex-row sm:items-center gap-4"
      style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}
    >
      <span className="shrink-0 w-10 h-10 rounded-xl grid place-items-center" style={{ background: 'rgb(var(--color-primary) / 0.16)' }}>
        <ShieldCheck size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold">Your app's accounts</p>
        <p className="text-[12px] muted leading-relaxed mt-0.5">
          Sign-ups are <strong>{mode === null ? 'being checked…' : open ? 'open' : 'closed'}</strong>
          {mode === null
            ? ''
            : open
              ? ` — anyone can create a PortfolioGenie account with a username and password${roles.length ? ` (role: ${roles.join(', ')})` : ''}.`
              : ' — while closed, every "create account" attempt is refused with code forbidden, and only you can create logins from the people panel.'}
          {mode !== null && open && !roles.length && ' One thing is missing: no account role is declared, so sign-ups are still refused — press "Open sign-ups" to repair it.'}
          {' '}Reset a forgotten password, add an account or disable someone there.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        <Button variant="soft" onClick={() => team.openAdmin({ userRoles: USER_ROLES })} className="!min-h-[38px] !py-2 text-[12.5px]">
          <Users2 size={15} /> Manage people
        </Button>
        <Button variant="ghost" onClick={toggleSignup} loading={busy} className="!min-h-[38px] !py-2 text-[12.5px]">
          <UserPlus size={15} /> {open ? 'Close sign-ups' : 'Open sign-ups'}
        </Button>
      </div>
    </section>
  )
}
