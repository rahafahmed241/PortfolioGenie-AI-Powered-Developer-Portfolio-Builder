import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, LayoutDashboard, LogIn, LogOut, UserRound } from 'lucide-react'
import { auth } from '../lib/auth'
import { clearDestination } from '../hooks/intent'

/**
 * The account block. On desktop it sits at the bottom-left of the sidebar, next to
 * the signed-in name; on mobile it is the header avatar and opens a sheet-like menu.
 * Signing out always ends the session for real — the stored token is destroyed, so
 * "Remember me" cannot bring it back — and lands on the login screen.
 */
export default function AccountMenu({ placement = 'up', label }) {
  const [user, setUser] = useState(() => auth.getCurrentUser())
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const navigate = useNavigate()
  const { pathname, search } = useLocation()

  useEffect(() => auth.onAuthChange(setUser), [])

  useEffect(() => {
    if (!open) return
    function onDoc(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('touchstart', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('touchstart', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const name = user ? user.displayName || user.email || 'Account' : 'Log in'
  const sub = user ? user.email && user.email !== name ? user.email : 'Signed in' : ''

  function onClick() {
    if (user) {
      setOpen((v) => !v)
      return
    }
    const here = `${pathname}${search || ''}`
    navigate(`/signin?next=${encodeURIComponent(here || '/build')}`)
  }

  function signOut() {
    setOpen(false)
    clearDestination()
    try {
      auth.signOut()
    } catch {}
    // Straight to the login screen, so the next person can use their own account.
    navigate('/signin', { replace: true })
  }

  const up = placement === 'up'

  return (
    <div className="relative min-w-0" ref={wrapRef}>
      <button
        onClick={onClick}
        title={user ? 'Account menu' : 'Log in'}
        aria-haspopup={user ? 'menu' : undefined}
        aria-expanded={user ? open : undefined}
        className={
          user && label
            ? 'w-full flex items-center gap-2 rounded-xl px-1.5 py-1.5 min-w-0 text-left transition hover:bg-[var(--surface-2)]'
            : 'flex items-center gap-2 rounded-full pl-1 pr-1 sm:pr-3 py-1 transition hover:bg-[var(--surface-2)]'
        }
        style={{ border: '1px solid var(--line)' }}
      >
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
        ) : (
          <span className="w-8 h-8 rounded-full grid place-items-center shrink-0" style={{ background: 'var(--surface-2)' }}>
            {user ? <UserRound size={16} /> : <LogIn size={15} />}
          </span>
        )}
        <span className={label ? 'min-w-0 flex-1' : 'hidden sm:block'}>
          <span className="block text-[12.5px] font-semibold truncate leading-tight">{name}</span>
          {label && sub && <span className="block text-[10.5px] muted truncate leading-tight">{sub}</span>}
        </span>
        {user && label && (up ? <ChevronUp size={14} className="muted shrink-0" /> : <ChevronDown size={14} className="muted shrink-0" />)}
      </button>

      {user && open && (
        <div
          role="menu"
          className={`absolute z-40 w-60 rounded-2xl p-1.5 animate-fade ${up ? 'left-0' : 'right-0'}`}
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            boxShadow: '0 20px 44px -22px rgba(0,0,0,0.45)',
            ...(up ? { bottom: '100%', marginBottom: 8 } : { top: '100%', marginTop: 8 }),
          }}
        >
          <div className="px-3 py-2" style={{ borderBottom: '1px solid var(--line)' }}>
            <p className="text-[13px] font-semibold truncate">{name}</p>
            {sub && <p className="text-[11px] muted truncate">{sub}</p>}
          </div>
          <button
            role="menuitem"
            onClick={() => { setOpen(false); navigate('/dashboard') }}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition hover:bg-[var(--surface-2)] mt-1"
          >
            <LayoutDashboard size={15} /> Dashboard
          </button>
          <button
            role="menuitem"
            onClick={signOut}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition hover:bg-[var(--surface-2)]"
            style={{ color: '#dc2626' }}
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}
