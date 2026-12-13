import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle, ArrowRight, AtSign, Eye, EyeOff, Info, KeyRound, Loader2, Lock, RefreshCw,
  ShieldCheck, Sparkles, UserRound,
} from 'lucide-react'
import { Button, useToast } from '../components/ui'
import { auth } from '../lib/auth'
import { team } from '../lib/team'
import { db } from '../lib/db'
import { openSignupsAsOwner, readSignupConfig } from '../hooks/ownerSetup'
import { rememberEnabled, setRemember } from '../hooks/sessionPrefs'
import { clearDestination, readDestination, rememberDestination, safePath } from '../hooks/intent'

const HANDLE_RE = /^[A-Za-z0-9_]{3,30}$/
// Deliberately practical, not RFC-exhaustive: catches the typos people actually make.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/

function friendly(err, mode, signupMode, roleCount) {
  const code = String((err && err.code) || '')
  const raw = `${code} ${(err && err.message) || ''}`.toLowerCase()
  // The server's refusal to create an account. Its real meaning is a setting, not a
  // glitch: sign-ups are closed on this app until its owner opens them.
  if (code.toLowerCase() === 'forbidden' || (err && err.status === 403)) {
    if (mode === 'signup') {
      return signupMode === 'invite'
        ? 'The server refused to create the account (code forbidden) because new accounts are closed on this PortfolioGenie — a setting only the app owner can change. If you are the owner: tap “App owner sign-in” below and sign in once, which opens sign-ups automatically, then come back. Anyone else: ask the owner to open sign-ups, or to create a login for you from Manage people.'
        : roleCount === 0
          ? 'Sign-ups are switched on, but no account role is declared on this app, so the server has nowhere to put a new account and refuses it (code forbidden). Only the app owner can repair that: sign in as owner and press “Open sign-ups” below. Anyone else: ask the owner to do that once.'
          : 'The server refused to create the account (code forbidden). Sign-ups on this app are open, so the most likely cause is that the username is already taken. Try a different username — or, if it still refuses, ask the owner to check Manage people.'
    }
    return `That account is not allowed to do this (code forbidden). If this keeps happening, ask the app owner to check your account in Manage people.`
  }
  if (raw.includes('network') || raw.includes('timeout') || raw.includes('failed to fetch')) {
    return 'We could not reach the server. Check your connection and try again — nothing you typed was lost.'
  }
  if (raw.includes('rate') || raw.includes('too many')) {
    return 'Too many attempts in a row. Wait a minute, then try again.'
  }
  if (raw.includes('already') || raw.includes('exists') || raw.includes('taken') || raw.includes('duplicate')) {
    return mode === 'signup'
      ? 'That username is already taken. Usernames are unique here — pick another one.'
      : 'That username is not recognised. Check the spelling, or create an account.'
  }
  if (raw.includes('closed') || raw.includes('disabled') || raw.includes('not allowed') || raw.includes('signup_disabled')) {
    return 'New accounts are closed on this PortfolioGenie right now. Ask the app owner to open sign-ups (their Dashboard → accounts card), then try again.'
  }
  if (raw.includes('pending') || raw.includes('approval')) {
    return 'This account is waiting to be approved by the app owner. You can log in once it is approved.'
  }
  if (raw.includes('incorrect') || raw.includes('invalid') || raw.includes('wrong') || raw.includes('credential') || raw.includes('password')) {
    return mode === 'login'
      ? 'Wrong username or password. Both are case-sensitive — check them and try again.'
      : 'Those details were not accepted. Check the email, the username and that the password is at least 6 characters.'
  }
  const suffix = code ? ` (code ${code})` : ''
  return `${(err && err.say) || 'That did not go through. Please try again.'}${suffix}`
}

export default function SignIn() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [mode, setMode] = useState(params.get('mode') === 'signup' ? 'signup' : 'login')
  const [email, setEmail] = useState('')
  const [handle, setHandle] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRememberBox] = useState(() => rememberEnabled())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  // Who may create an account here: 'invite' (closed) | 'approval' | 'anyone' | null.
  // Read from the server so a refusal names its real cause instead of guessing.
  const [signupMode, setSignupMode] = useState(null)
  // The roles a sign-up can land on. Without at least one, the create is refused even
  // with sign-ups "open" — that was the actual cause of the forbidden error.
  const [signupRoles, setSignupRoles] = useState([])
  const [fixing, setFixing] = useState(false)

  useEffect(() => {
    let alive = true
    readSignupConfig().then((c) => {
      if (!alive) return
      setSignupMode(c ? c.mode : null)
      setSignupRoles(c ? c.roles : [])
    })
    return () => { alive = false }
  }, [])

  const next = safePath(params.get('next') || readDestination() || '/build', '/build')

  useEffect(() => { rememberDestination(next) }, [next])

  useEffect(() => {
    // A session created elsewhere in the app sends the person to their destination.
    const unsub = auth.onAuthChange((u) => {
      if (u) {
        clearDestination()
        navigate(next, { replace: true })
      }
    })
    return unsub
  }, [next, navigate])

  function check() {
    if (mode === 'signup') {
      if (!email.trim()) return 'Enter your email address.'
      if (!EMAIL_RE.test(email.trim())) return 'That email address does not look right — check it, for example name@example.com.'
    }
    if (!handle.trim()) return mode === 'login' ? 'Enter your username.' : 'Choose a username.'
    if (handle.includes('@')) {
      return 'Logging in uses your username, not your email address. Type the username you chose when you signed up.'
    }
    if (!HANDLE_RE.test(handle.trim())) return 'Usernames are 3–30 characters — letters, numbers or underscores only, no spaces.'
    if (!password) return 'Enter your password.'
    if (mode === 'signup' && password.length < 6) return 'Choose a password with at least 6 characters.'
    return ''
  }

  async function submit(e) {
    e.preventDefault()
    const problem = check()
    if (problem) { setError(problem); return }
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') {
        setRemember(remember)
        await team.login({ handle: handle.trim(), password })
        clearDestination()
        toast('Welcome back', 'success')
        navigate(next, { replace: true })
      } else {
        setRemember(remember)
        const result = await team.signUp({
          handle: handle.trim(),
          password,
          displayName: handle.trim(),
        })
        if (result && result.pending) {
          setMode('login')
          setPassword('')
          setError('Your account request was sent. The app owner approves new accounts before first login — you will be able to log in once they do.')
          return
        }
        // Keep the email with the account. It is the owner's way to reach this person
        // and is readable only by them and the app owner — never by other users.
        try {
          const uid = (result && result.user && result.user.id) || 'me'
          await db.insertShared(
            'profiles',
            {
              email: email.trim(),
              handle: handle.trim(),
              displayName: handle.trim(),
              joinedAt: new Date().toISOString(),
            },
            `profile-${uid}`,
            { visibleTo: 'creator-and-admin' },
          )
        } catch {
          // The account exists; losing the email copy must not fail the sign-up.
        }
        clearDestination()
        toast('Account created — welcome to PortfolioGenie', 'success')
        navigate(next, { replace: true })
      }
    } catch (err) {
      setError(friendly(err, mode, signupMode, signupRoles.length))
    } finally {
      setBusy(false)
    }
  }

  function switchMode() {
    setMode((m) => (m === 'login' ? 'signup' : 'login'))
    setError('')
  }

  async function recheckSignups() {
    const c = await readSignupConfig()
    setSignupMode(c ? c.mode : null)
    setSignupRoles(c ? c.roles : [])
  }

  // The owner's one-time fix, right where the problem shows up: makes the users
  // list, opens sign-ups, then re-reads the setting so the card tells the truth.
  async function ownerOpenSignups() {
    setFixing(true)
    setError('')
    try {
      const res = await openSignupsAsOwner({ force: true })
      setSignupMode(res.mode)
      setSignupRoles(res.roles || [])
      if (res.ok) toast('Sign-ups are open — accounts can be created now', 'success')
      else if (res.mode === 'invite') setError('Sign-ups are still closed. Only the app owner signed in inside the app can change this — use Manage people from the Dashboard.')
      else setError('Sign-ups are set to open, but the account role could not be declared, so creates would still be refused. Open Manage people from the Dashboard and set “Who can sign up” there.')
    } finally {
      setFixing(false)
    }
  }

  async function ownerSignIn() {
    setBusy(true)
    setError('')
    try {
      const user = await auth.signIn()
      if (user) {
        clearDestination()
        navigate(next, { replace: true })
      }
    } catch {
      setError('The owner sign-in window could not open here. Try it on the published app in a normal browser tab.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-full w-full flex items-center justify-center px-4 py-10 md:py-16">
      <div className="w-full max-w-[420px] animate-fade">
        {/* PortfolioGenie mark — the only branding on this screen */}
        <div className="flex items-center justify-center gap-2.5 mb-7">
          <span
            className="grid place-items-center rounded-xl"
            style={{ width: 38, height: 38, background: 'rgb(var(--color-primary))', color: 'var(--on-primary)', boxShadow: '0 10px 24px -12px rgb(var(--color-primary))' }}
          >
            <Sparkles size={19} />
          </span>
          <span className="display font-semibold tracking-tight text-[17px]">
            Portfolio<span style={{ color: 'rgb(var(--color-primary))' }}>Genie</span>
          </span>
        </div>

        <div className="card p-6 md:p-8">
          <h1 className="display text-[1.55rem] font-bold leading-tight">
            {mode === 'login' ? 'Log in' : 'Create your account'}
          </h1>
          <p className="text-[13px] muted leading-relaxed mt-1.5">
            {mode === 'login'
              ? 'Your portfolios, drafts and QR codes are waiting.'
              : 'One account holds every portfolio you build.'}
          </p>

          {mode === 'signup' && signupMode === 'invite' && (
            <div
              className="mt-4 flex items-start gap-2 rounded-xl p-3 text-[12px] leading-relaxed animate-fade"
              style={{ background: 'rgb(var(--color-secondary) / 0.10)', border: '1px solid rgb(var(--color-secondary) / 0.30)' }}
              role="status"
            >
              <Info size={15} className="shrink-0 mt-0.5" />
              <span>
                <strong>New accounts are closed here right now.</strong> Creating one is refused by the server
                (code forbidden) until the app owner opens sign-ups — it is a setting, not a mistake on your side.
                {' '}If you are the owner, this fixes it in one tap:
                <button
                  type="button"
                  onClick={ownerOpenSignups}
                  disabled={fixing}
                  className="ml-1 inline-flex items-center gap-1 font-semibold underline disabled:opacity-60"
                  style={{ color: 'rgb(var(--color-primary))' }}
                >
                  {fixing && <Loader2 size={11} className="animate-spin" />} Open sign-ups
                </button>
                {' · '}
                <button
                  type="button"
                  onClick={recheckSignups}
                  className="inline-flex items-center gap-1 font-semibold underline"
                  style={{ color: 'rgb(var(--color-primary))' }}
                >
                  <RefreshCw size={11} /> Check again
                </button>
                <span className="block muted mt-1">Not the owner? Ask them to open sign-ups, or to create a login for you.</span>
              </span>
            </div>
          )}

          {mode === 'signup' && signupMode === 'approval' && (
            <p className="mt-4 text-[11.5px] muted leading-relaxed" role="status">
              New accounts here wait for the app owner's approval. Create one now and you can log in once it is approved.
            </p>
          )}

          {mode === 'signup' && signupMode && signupMode !== 'invite' && signupRoles.length === 0 && (
            <div
              className="mt-4 flex items-start gap-2 rounded-xl p-3 text-[12px] leading-relaxed animate-fade"
              style={{ background: 'rgb(var(--color-secondary) / 0.10)', border: '1px solid rgb(var(--color-secondary) / 0.30)' }}
              role="status"
            >
              <Info size={15} className="shrink-0 mt-0.5" />
              <span>
                <strong>Sign-ups are switched on, but no account role is declared.</strong> A new account has to land
                on a role, so the server still refuses every create (code forbidden) until one is set.
                {' '}If you are the owner, this repairs it in one tap:
                <button
                  type="button"
                  onClick={ownerOpenSignups}
                  disabled={fixing}
                  className="ml-1 inline-flex items-center gap-1 font-semibold underline disabled:opacity-60"
                  style={{ color: 'rgb(var(--color-primary))' }}
                >
                  {fixing && <Loader2 size={11} className="animate-spin" />} Repair sign-ups
                </button>
                {' · '}
                <button
                  type="button"
                  onClick={recheckSignups}
                  className="inline-flex items-center gap-1 font-semibold underline"
                  style={{ color: 'rgb(var(--color-primary))' }}
                >
                  <RefreshCw size={11} /> Check again
                </button>
              </span>
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {mode === 'signup' && (
              <label className="block">
                <span className="text-[12.5px] font-semibold">Email</span>
                <div className="relative mt-1.5">
                  <AtSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 muted pointer-events-none" />
                  <input
                    type="email"
                    name="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck="false"
                    placeholder="you@example.com"
                    className="input !pl-9"
                  />
                </div>
                <span className="text-[11px] muted mt-1 block">
                  Kept with your account for contact. Your username below is what you log in with.
                </span>
              </label>
            )}

            <label className="block">
              <span className="text-[12.5px] font-semibold">Username</span>
              <div className="relative mt-1.5">
                <UserRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 muted pointer-events-none" />
                <input
                  type="text"
                  name="username"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  placeholder="rehaf_ahmed"
                  className="input !pl-9"
                />
              </div>
              <span className="text-[11px] muted mt-1 block">
                {mode === 'signup'
                  ? 'This is your account name on PortfolioGenie. 3–30 characters: letters, numbers, underscores.'
                  : 'The username you chose at sign-up — not your email address.'}
              </span>
            </label>

            <label className="block">
              <span className="text-[12.5px] font-semibold">Password</span>
              <div className="relative mt-1.5">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 muted pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  className="input !pl-9 !pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 grid place-items-center rounded-lg muted transition hover:bg-[var(--surface-2)]"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {mode === 'signup' && (
                <span className="text-[11px] muted mt-1 block">At least 6 characters. It is never stored in this app.</span>
              )}
            </label>

            {mode === 'login' && (
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRememberBox(e.target.checked)}
                  className="mt-0.5 w-4 h-4 shrink-0 rounded"
                  style={{ accentColor: 'rgb(var(--color-primary))' }}
                />
                <span className="text-[12.5px] leading-snug">
                  <span className="font-semibold">Remember me</span>
                  <span className="block muted text-[11.5px] leading-relaxed">
                    Stay logged in on this browser until you sign out. Leave it unticked and the session ends when you close the browser.
                  </span>
                </span>
              </label>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl p-3 text-[12.5px] leading-relaxed animate-fade"
                style={{ background: 'rgb(var(--color-secondary) / 0.12)', border: '1px solid rgb(var(--color-secondary) / 0.35)' }}
              >
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" loading={busy} className="w-full">
              {mode === 'login' ? (
                <>Log in <ArrowRight size={16} /></>
              ) : (
                <>Create account <ArrowRight size={16} /></>
              )}
            </Button>
          </form>

          <div className="mt-4 text-center text-[12.5px]">
            {mode === 'login' ? (
              <p className="muted">
                New to PortfolioGenie?{' '}
                <button type="button" onClick={switchMode} className="font-semibold underline" style={{ color: 'rgb(var(--color-primary))' }}>
                  Create an account
                </button>
              </p>
            ) : (
              <p className="muted">
                Already have an account?{' '}
                <button type="button" onClick={switchMode} className="font-semibold underline" style={{ color: 'rgb(var(--color-primary))' }}>
                  Log in
                </button>
              </p>
            )}
          </div>

          {mode === 'login' && (
            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => setHelpOpen((v) => !v)}
                aria-expanded={helpOpen}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold muted underline transition hover:opacity-80"
              >
                <KeyRound size={13} /> Forgot password?
              </button>
              {helpOpen && (
                <p className="text-[12px] muted leading-relaxed mt-2 rounded-xl p-3 text-left animate-fade" style={{ background: 'var(--surface-2)' }}>
                  Passwords are reset by the PortfolioGenie owner — no reset email is sent, so nothing sits in an inbox.
                  Ask the owner to open <strong>Manage people</strong> from their dashboard, then set a new password for
                  your username. Come back here and log in with it.
                </p>
              )}
            </div>
          )}

          <p className="mt-5 flex items-start gap-2 text-[11.5px] muted leading-relaxed" style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
            <ShieldCheck size={14} className="shrink-0 mt-0.5" />
            <span>Your password is checked on the server and never stored in this app or your browser. Only you can edit the portfolios in your account.</span>
          </p>
        </div>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={ownerSignIn}
            disabled={busy}
            className="inline-flex items-center gap-1.5 text-[11.5px] muted underline transition hover:opacity-80 disabled:opacity-50"
          >
            {busy && <Loader2 size={12} className="animate-spin" />} App owner sign-in
          </button>
          <p className="text-[11px] muted mt-1 opacity-80">For the person who owns this PortfolioGenie app.</p>
        </div>

        <p className="text-center text-[12px] muted mt-6">
          <Link to="/templates" className="font-semibold underline" style={{ color: 'rgb(var(--color-primary))' }}>
            Browse templates
          </Link>{' '}
          without an account — browsing stays open to everyone.
        </p>
      </div>
    </div>
  )
}
