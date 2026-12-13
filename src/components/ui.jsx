import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Loader2, X } from 'lucide-react'

export function Spinner({ size = 16, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />
}

export function Button({ variant = 'primary', className = '', children, loading, ...rest }) {
  const cls = {
    primary: 'btn-primary',
    accent: 'btn-accent',
    soft: 'btn-soft',
    ghost: 'btn-ghost',
    danger: 'btn bg-red-500 text-white hover:bg-red-600',
  }[variant]
  return (
    <button className={`btn ${cls} ${className}`} disabled={loading || rest.disabled} {...rest}>
      {loading && <Spinner />}
      {children}
    </button>
  )
}

/** Picks readable ink for a hex background. */
export function readableOn(hex) {
  if (!hex) return '#111'
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const r = parseInt(full.slice(0, 2), 16) || 0
  const g = parseInt(full.slice(2, 4), 16) || 0
  const b = parseInt(full.slice(4, 6), 16) || 0
  const lin = (c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return L > 0.45 ? '#111114' : '#ffffff'
}

export function Modal({ open, onClose, title, subtitle, children, footer, wide }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const host = document.getElementById('app-shell') || document.body
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm animate-fade"
      style={{ height: 'var(--visual-height, 100dvh)' }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        className={`w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} flex flex-col rounded-t-3xl md:rounded-3xl overflow-hidden animate-rise`}
        style={{
          background: 'var(--surface)',
          color: 'var(--ink)',
          border: '1px solid var(--line)',
          maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)',
        }}
      >
        <div className="flex items-start gap-3 px-5 pt-4 pb-3 md:px-6 md:pt-5 border-b hairline shrink-0">
          <div className="min-w-0 flex-1">
            {title && <h3 className="text-lg font-semibold truncate">{title}</h3>}
            {subtitle && <p className="text-sm muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 w-9 h-9 grid place-items-center rounded-full hover:bg-[var(--surface-2)] transition"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4 md:px-6 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3 md:px-6 border-t hairline flex flex-wrap items-center justify-end gap-2 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:pb-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    host,
  )
}

export function Field({ label, hint, error, required, optional, children, className = '', id }) {
  return (
    <label className={`block ${className}`} id={id}>
      {label && (
        <span className="label">
          {label}
          {required && <span style={{ color: 'var(--bad-ink)' }} aria-hidden="true"> *</span>}
          {optional && (
            <span className="font-normal normal-case tracking-normal" style={{ opacity: 0.65 }}> (optional)</span>
          )}
        </span>
      )}
      {children}
      {error ? (
        <span className="block text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--bad-ink)' }} role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="block text-xs muted mt-1.5 leading-relaxed">{hint}</span>
      ) : null}
    </label>
  )
}

/* ── Toasts ─────────────────────────────────────────── */

const ToastCtx = createContext(() => {})
export function useToast() {
  return useContext(ToastCtx)
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const idRef = useRef(0)

  const push = useCallback((message, tone = 'info') => {
    const id = ++idRef.current
    setItems((prev) => [...prev, { id, message, tone }])
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4200)
  }, [])

  const host = typeof document !== 'undefined' ? document.getElementById('app-shell') : null
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {host &&
        createPortal(
          <div className="fixed left-1/2 -translate-x-1/2 z-[60] w-[min(92vw,26rem)] space-y-2 pointer-events-none"
               style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.5rem)' }}>
            {items.map((t) => (
              <div
                key={t.id}
                className="animate-rise rounded-2xl px-4 py-3 text-sm font-medium shadow-lg flex items-start gap-2"
                style={{
                  background: t.tone === 'error' ? '#dc2626' : t.tone === 'success' ? '#15803d' : 'var(--ink)',
                  color: '#fff',
                }}
              >
                {t.tone === 'success' ? <Check size={16} className="mt-0.5 shrink-0" /> : null}
                <span className="min-w-0">{t.message}</span>
              </div>
            ))}
          </div>,
          host,
        )}
    </ToastCtx.Provider>
  )
}

/* ── Small shared bits ──────────────────────────────── */

export function Segmented({ options, value, onChange, className = '' }) {
  return (
    <div className={`inline-flex w-full sm:w-auto max-w-full p-1 rounded-full ${className}`} style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className="flex-1 sm:flex-none px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap"
            style={{
              background: active ? 'var(--surface)' : 'transparent',
              color: active ? 'var(--ink)' : 'var(--muted)',
              boxShadow: active ? '0 1px 3px rgba(0,0,0,.12)' : 'none',
            }}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function ScoreRing({ score, size = 132, label }) {
  const r = (size - 14) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, score || 0))
  const color = pct >= 80 ? '#16a34a' : pct >= 60 ? '#d97706' : '#dc2626'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--surface-3)" strokeWidth="10" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * pct) / 100}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <div className="text-3xl font-semibold display" style={{ color }}>
          {Math.round(pct)}%
        </div>
        {label && <div className="text-[11px] muted mt-0.5 px-3">{label}</div>}
      </div>
    </div>
  )
}

export function Empty({ icon: Icon, title, body, action }) {
  return (
    <div className="text-center py-14 px-6 animate-fade">
      {Icon && (
        <div className="w-14 h-14 rounded-2xl grid place-items-center mx-auto mb-4" style={{ background: 'var(--surface-2)' }}>
          <Icon size={24} className="muted" />
        </div>
      )}
      <h3 className="text-lg font-semibold mb-1.5">{title}</h3>
      {body && <p className="text-sm muted max-w-sm mx-auto leading-relaxed">{body}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  )
}

export function SectionHead({ eyebrow, title, body, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] mb-2" style={{ color: 'rgb(var(--color-primary))' }}>
            {eyebrow}
          </div>
        )}
        <h2 className="text-2xl md:text-3xl font-semibold">{title}</h2>
        {body && <p className="text-sm muted mt-2 max-w-xl leading-relaxed">{body}</p>}
      </div>
      {action}
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} />
}
