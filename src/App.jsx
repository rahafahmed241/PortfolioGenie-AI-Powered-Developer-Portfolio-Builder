import { useEffect, useRef, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Compass, Home as HomeIcon, LayoutDashboard, LayoutGrid, Menu, Moon, ScanSearch, ShieldCheck, Sparkles, Sun, X,
} from 'lucide-react'
import { ThemeProvider, useTheme } from './hooks/useTheme'
import { ToastProvider } from './components/ui'
import AccountMenu from './components/AccountMenu'
import RequireAuth from './components/RequireAuth'
import Home from './pages/Home'
import Templates from './pages/Templates'
import Explore from './pages/Explore'
import Review from './pages/Review'
import Dashboard from './pages/Dashboard'
import Builder from './pages/Builder'
import PublicPortfolio from './pages/PublicPortfolio'
import Admin from './pages/Admin'
import SignIn from './pages/SignIn'
import { auth } from './lib/auth'
import { useIsOwner } from './hooks/useOwner'
import { openSignupsAsOwner } from './hooks/ownerSetup'
import { clearDestination } from './hooks/intent'
import { beginPageSession, shouldEndSessionOnLaunch, touchPageSession } from './hooks/sessionPrefs'

// A launch that is really an OAuth return (Google / Apple bring the page back
// with a token or an error in the URL). Nothing may sign the person out here.
function isAuthReturn() {
  try {
    const url = `${window.location.search}${window.location.hash}`
    return /(access_token|refresh_token|provider_token|code=|error_description)/.test(url)
  } catch {
    return false
  }
}

// "Remember me" enforcement. The decision MUST be taken before the browser-session
// marker is written — once beginPageSession() has run, every launch looks like a
// continuation and the check can never fire. Never runs on an OAuth return, which
// brings the page back already signed in.
if (typeof window !== 'undefined' && !isAuthReturn()) {
  try {
    const endOnLaunch = shouldEndSessionOnLaunch()
    beginPageSession()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') touchPageSession()
    })
    // Signed in without "Remember me": this is a fresh browser session, so the
    // stored token is destroyed before anything renders. A real sign-out, not a
    // hidden screen — the next visit starts at the login screen.
    if (endOnLaunch && auth.getCurrentUser()) auth.signOut()
  } catch {}
}

const NAV = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  { to: '/templates', label: 'Templates', icon: LayoutGrid },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/review', label: 'Review', icon: ScanSearch },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
]

// Shown to the app owner only.
const ADMIN_NAV = { to: '/admin', label: 'Admin', icon: ShieldCheck }

function useNav() {
  const owner = useIsOwner()
  return owner ? [...NAV, ADMIN_NAV] : NAV
}

function Brand({ small }) {
  return (
    <NavLink to="/" className="flex items-center gap-2.5 min-w-0 group">
      <span
        className="grid place-items-center rounded-xl shrink-0 transition-transform group-hover:scale-105"
        style={{
          width: small ? 32 : 36,
          height: small ? 32 : 36,
          background: 'rgb(var(--color-primary))',
          color: 'var(--on-primary)',
          boxShadow: '0 8px 20px -10px rgb(var(--color-primary))',
        }}
      >
        <Sparkles size={small ? 16 : 18} />
      </span>
      <span className="display font-semibold tracking-tight text-[14px] sm:text-[15px] leading-none truncate">
        Portfolio<span style={{ color: 'rgb(var(--color-primary))' }}>Genie</span>
      </span>
    </NavLink>
  )
}

function ThemeToggle() {
  const { theme, toggle } = useTheme()
  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      className="w-10 h-10 shrink-0 grid place-items-center rounded-full transition hover:bg-[var(--surface-2)]"
      style={{ border: '1px solid var(--line)' }}
    >
      {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  )
}

/**
 * Small-screen navigation. Everything the desktop sidebar holds lives here: every
 * destination, the "Start building" entry, the theme switch and the account block
 * with Sign out. It is always mounted and slides in/out so opening and closing are
 * both animated; the body is scrollable when the list is taller than the screen.
 */
function MobileMenu({ open, onClose }) {
  const nav = useNav()
  const [user, setUser] = useState(() => auth.getCurrentUser())
  const navigate = useNavigate()
  const { pathname, search } = useLocation()

  useEffect(() => auth.onAuthChange(setUser), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const name = user ? user.displayName || user.email || 'Account' : ''
  const sub = user ? (user.email && user.email !== name ? user.email : 'Signed in') : ''

  function go(to) {
    onClose()
    navigate(to)
  }

  function signOut() {
    onClose()
    clearDestination()
    try { auth.signOut() } catch {}
    // Straight to the login screen, so the next person can use their own account.
    navigate('/signin', { replace: true })
  }

  return (
    <div className={`md:hidden fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={`absolute inset-y-0 left-0 w-[min(86vw,20rem)] max-w-full flex flex-col shadow-2xl transition-transform duration-300 ease-out ${open ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ background: 'var(--surface)', borderRight: '1px solid var(--line)' }}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b hairline pt-[calc(0.75rem+env(safe-area-inset-top,0px))]">
          <Brand small />
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="w-10 h-10 -mr-1 shrink-0 grid place-items-center rounded-full transition hover:bg-[var(--surface-2)]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3">
          <nav className="space-y-1">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-3 text-[14px] font-medium transition ${
                    isActive ? '' : 'muted hover:bg-[var(--surface-2)]'
                  }`
                }
                style={({ isActive }) =>
                  isActive ? { background: 'var(--surface-2)', color: 'var(--ink)' } : undefined
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={18} strokeWidth={isActive ? 2.4 : 2} className="shrink-0" />
                    <span className="truncate">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <NavLink to="/build" className="btn btn-primary w-full !min-h-[44px] text-[13.5px] mt-3">
            <Sparkles size={15} /> Start building
          </NavLink>

          <div className="mt-4 pt-4 border-t hairline">
            {user ? (
              <>
                <div className="flex items-center gap-2.5 px-1 py-1.5 min-w-0">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
                  ) : (
                    <span className="w-9 h-9 rounded-full grid place-items-center shrink-0" style={{ background: 'var(--surface-2)' }}>
                      <LayoutDashboard size={15} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold truncate leading-tight">{name}</p>
                    {sub && <p className="text-[11px] muted truncate leading-tight">{sub}</p>}
                  </div>
                </div>

                <button
                  onClick={() => go('/dashboard')}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-3 text-[13.5px] font-medium transition hover:bg-[var(--surface-2)]"
                >
                  <LayoutDashboard size={16} className="shrink-0" /> Dashboard
                </button>

                <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2">
                  <span className="text-[13.5px] font-medium">Theme</span>
                  <ThemeToggle />
                </div>

                <button
                  onClick={signOut}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-3 text-[13.5px] font-semibold transition hover:bg-[var(--surface-2)]"
                  style={{ color: '#dc2626' }}
                >
                  <X size={16} className="shrink-0" /> Sign out
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => go(`/signin?next=${encodeURIComponent(`${pathname}${search || ''}` || '/build')}`)}
                  className="btn btn-primary w-full !min-h-[44px] text-[13.5px]"
                >
                  Log in
                </button>
                <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 mt-1">
                  <span className="text-[13.5px] font-medium">Theme</span>
                  <ThemeToggle />
                </div>
              </>
            )}
          </div>
        </div>

        <div className="shrink-0 px-4 py-3 border-t hairline pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
          <p className="text-[10.5px] muted leading-relaxed">PortfolioGenie — one draft, a website, a PDF and a QR code.</p>
        </div>
      </aside>
    </div>
  )
}

function ScrollReset({ scrollRef }) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [pathname, scrollRef])
  return null
}

function Shell() {
  const nav = useNav()
  const scrollRef = useRef(null)
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  // Standing setting, applied once the owner is signed in anywhere in the app:
  // new people must be able to create an account without the owner first opening
  // the Dashboard. Creates the users list and opens sign-ups (`keep` applies it
  // only while the owner has chosen nothing, so their later choice in the people
  // panel is never overwritten). Without this, every sign-up is refused.
  useEffect(() => {
    const unsub = auth.onAuthChange(() => {
      if (auth.isAppOwner()) {
        openSignupsAsOwner().catch(() => {})
      }
    })
    return unsub
  }, [])

  // A navigation always closes the drawer, whichever link was used.
  useEffect(() => { setMenuOpen(false) }, [pathname])

  const bare = pathname.startsWith('/p/')
  const building = pathname.startsWith('/build')
  if (bare) {
    return (
      <div className="h-full overflow-y-auto">
        <Routes>
          <Route path="/p/:slug" element={<PublicPortfolio />} />
        </Routes>
      </div>
    )
  }

  return (
    <div className="h-full flex">
      {/* desktop sidebar */}
      <aside className="hidden md:flex md:w-[248px] shrink-0 flex-col gap-1 p-4 border-r hairline" style={{ background: 'var(--surface)' }}>
        <div className="px-2 py-3 mb-2"><Brand /></div>
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? '' : 'muted hover:bg-[var(--surface-2)]'
              }`
            }
            style={({ isActive }) =>
              isActive ? { background: 'var(--surface-2)', color: 'var(--ink)' } : undefined
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={17} strokeWidth={isActive ? 2.4 : 2} />
                {label}
              </>
            )}
          </NavLink>
        ))}
        <div className="mt-auto space-y-3">
          <div className="rounded-2xl p-4" style={{ background: 'var(--surface-2)' }}>
            <p className="text-xs font-semibold mb-1">Publish-ready in minutes</p>
            <p className="text-[11.5px] muted leading-relaxed mb-3">A portfolio site, a PDF, and a QR code — all from one draft.</p>
            <NavLink to="/build" className="btn btn-primary w-full !min-h-[38px] !py-1.5 text-xs">
              Start building
            </NavLink>
          </div>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <AccountMenu placement="up" label="account" />
            </div>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* mobile header */}
        <header
          className="md:hidden shrink-0 flex items-center justify-between gap-2 px-3 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top,0px))] border-b hairline"
          style={{ background: 'var(--surface)' }}
        >
          <div className="flex items-center gap-1 min-w-0">
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              className="w-10 h-10 -ml-1 shrink-0 grid place-items-center rounded-full transition hover:bg-[var(--surface-2)]"
            >
              <Menu size={19} />
            </button>
            <Brand small />
          </div>
          <AccountMenu placement="down" />
        </header>

        <main
          ref={scrollRef}
          className={`flex-1 min-h-0 overflow-y-auto ${building ? '' : 'pb-[calc(1rem+env(safe-area-inset-bottom,0px))] md:pb-0'}`}
        >
          <ScrollReset scrollRef={scrollRef} />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/build" element={<RequireAuth><Builder /></RequireAuth>} />
            <Route path="/build/:id" element={<RequireAuth><Builder /></RequireAuth>} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/review" element={<Review />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
            <Route path="/p/:slug" element={<PublicPortfolio />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
      </div>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <HashRouter>
          <Shell />
        </HashRouter>
      </ToastProvider>
    </ThemeProvider>
  )
}
