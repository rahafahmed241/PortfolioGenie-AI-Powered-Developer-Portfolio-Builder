import { useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { readableOn } from '../ui'

/* ── colour helpers ─────────────────────────────────── */

export function hexToRgb(hex) {
  const h = (hex || '#000').replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ]
}

export function rgbTriplet(hex) {
  return hexToRgb(hex).join(',')
}

export function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${a})`
}

/**
 * Everything a premium template needs from the person's palette, resolved once.
 * `ink` is whatever reads on the background, so a light palette and a dark one
 * both work without the template knowing which it got.
 */
export function palette(colors) {
  const bg = colors?.bg || '#0A0A0F'
  const accent = colors?.accent || '#B8FF3C'
  const primary = colors?.primary || '#F2EFE4'
  const ink = readableOn(bg)
  const onAccent = readableOn(accent)
  const inkRgb = rgbTriplet(ink)
  const accentRgb = rgbTriplet(accent)
  const navBg = /^#[0-9a-f]{6}$/i.test(bg) ? `${bg}e6` : bg
  return {
    bg,
    accent,
    primary,
    ink,
    onAccent,
    inkRgb,
    accentRgb,
    navBg,
    muted: `rgba(${inkRgb},0.64)`,
    dim: `rgba(${inkRgb},0.45)`,
    faint: `rgba(${inkRgb},0.10)`,
    line: `rgba(${inkRgb},0.17)`,
    vars: {
      '--pg-bg': bg,
      '--pg-ink': ink,
      '--pg-accent': accent,
      '--pg-primary': primary,
      '--pg-ink-rgb': inkRgb,
      '--pg-accent-rgb': accentRgb,
      '--pg-on-accent': onAccent,
      '--pg-plate': `rgba(${inkRgb},0.06)`,
    },
  }
}

/* ── data ───────────────────────────────────────────── */

/** Normalises a draft into display-ready lists, with private details gated. */
export function normalize(data) {
  const d = data || {}
  const links = d.links || {}
  const showEmail = !!d.showEmail && !!links.email
  const showPhone = !!d.showPhone && !!d.phone
  return {
    name: (d.name || '').trim() || 'Your Name',
    title: d.title || '',
    specialty: d.specialty || '',
    level: d.level || '',
    location: d.location || '',
    bio: d.bio || '',
    skills: (d.skills || []).filter(Boolean),
    projects: (d.projects || []).filter((p) => p && p.name),
    experience: (d.experience || []).filter((e) => e && (e.role || e.company)),
    education: (d.education || []).filter((e) => e && e.school),
    testimonials: (d.testimonials || []).filter((x) => x && x.quote),
    showEmail,
    showPhone,
    email: showEmail ? links.email : '',
    phone: showPhone ? d.phone : '',
    github: links.github || '',
    linkedin: links.linkedin || '',
    website: links.website || '',
    hasLinks: Boolean(
      showEmail || showPhone || links.github || links.linkedin || links.website || d.location,
    ),
  }
}

/** The section list, with empty sections dropped so no nav link leads nowhere. */
export function buildSections(x) {
  return [
    { id: 'about', label: 'About', show: !!x.bio },
    { id: 'skills', label: 'Skills', show: x.skills.length > 0 },
    { id: 'projects', label: 'Projects', show: x.projects.length > 0 },
    { id: 'experience', label: 'Experience', show: x.experience.length > 0 },
    { id: 'education', label: 'Education', show: x.education.length > 0 },
    { id: 'words', label: 'Kind words', show: x.testimonials.length > 0 },
    { id: 'contact', label: 'Contact', show: true },
  ].filter((s) => s.show)
}

export function initialsOf(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'Y'
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
}

/** Strips a protocol so a link reads as text. */
export function prettyUrl(url) {
  return (url || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
}

export function githubHandle(url) {
  return prettyUrl(url).replace(/^github\.com\//i, '')
}

export function linkedinHandle(url) {
  return prettyUrl(url).replace(/^linkedin\.com\/in\//i, '').replace(/^linkedin\.com\//i, '')
}

/* ── measuring / motion ─────────────────────────────── */

/** Width of the element itself, so a template adapts to its real room. */
export function useElemWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof ResizeObserver === 'undefined') {
      setW(el.getBoundingClientRect().width)
      return
    }
    const ro = new ResizeObserver((entries) => setW(entries[0].contentRect.width))
    ro.observe(el)
    setW(el.getBoundingClientRect().width)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

export function useReducedMotion() {
  const [reduce, setReduce] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    setReduce(mq.matches)
    const onChange = (e) => setReduce(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])
  return reduce
}

/**
 * Fades a block in the first time it is seen. Nested inside a scroll container
 * or the plain viewport alike, and switched off entirely for reduced motion —
 * where the content is simply there from the start.
 */
export function Reveal({ children, delay = 0, style, className = '', y = 20 }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce || typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setShown(true)
            io.disconnect()
          }
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`pgv-reveal ${className}`.trim()}
      data-shown={shown ? 'true' : 'false'}
      style={{ transitionDelay: `${delay}ms`, '--pgv-y': `${y}px`, ...style }}
    >
      {children}
    </div>
  )
}

/* ── navigation ─────────────────────────────────────── */

/**
 * Sticky section nav with a scroll-spy highlight. The scrolling container is
 * discovered at runtime, so it tracks correctly on the published page, inside
 * the builder preview and inside a phone-shaped frame.
 */
export function useSectionNav({ sections, navH, fluid }) {
  const [active, setActive] = useState('hero')
  const [menuOpen, setMenuOpen] = useState(false)
  const refs = useRef({})
  const key = sections.map((s) => s.id).join(',')

  useEffect(() => {
    const first =
      refs.current.about || refs.current.skills || refs.current.projects || refs.current.contact
    if (!first) return

    let node = first.parentElement
    while (node && node !== document.body && node !== document.documentElement) {
      const st = getComputedStyle(node)
      if (/(auto|scroll)/.test(st.overflowY) && node.scrollHeight > node.clientHeight + 4) break
      node = node.parentElement
    }
    const scroller =
      node && node !== document.body && node !== document.documentElement ? node : null
    const target = scroller || window

    function measure() {
      const base = scroller ? scroller.getBoundingClientRect().top : 0
      let current = 'hero'
      for (const s of sections) {
        const el = refs.current[s.id]
        if (!el) continue
        if (el.getBoundingClientRect().top - base <= navH + 24) current = s.id
      }
      setActive(current)
    }

    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(measure)
    }
    target.addEventListener('scroll', onScroll, { passive: true })
    measure()
    return () => {
      target.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, navH])

  function register(id, el) {
    refs.current[id] = el
  }

  function goTo(id) {
    setMenuOpen(false)
    // Inside the scaled preview canvas there is nothing to scroll — a click must
    // never scroll the app around it instead.
    if (!fluid) return
    const el = refs.current[id]
    if (!el) return
    setActive(id)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }

  return { active, menuOpen, setMenuOpen, register, goTo }
}

const NAV_VARIANT = {
  bar: {
    shell: (t) => ({ background: t.navBg, borderBottom: `1px solid ${t.faint}` }),
    brandFont: "'Space Grotesk', 'Inter', sans-serif",
    brandSize: 17,
    brandWeight: 700,
    link: { fontSize: 11.5, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase' },
  },
  glass: {
    shell: (t) => ({ background: t.navBg, borderBottom: `1px solid ${t.faint}` }),
    brandFont: "'Inter', system-ui, sans-serif",
    brandSize: 14.5,
    brandWeight: 600,
    link: { fontSize: 12.5, fontWeight: 500, letterSpacing: '0' },
  },
  console: {
    shell: (t) => ({ background: t.bg, borderBottom: `1px solid ${t.faint}` }),
    brandFont: "'JetBrains Mono', monospace",
    brandSize: 12.5,
    brandWeight: 500,
    link: { fontSize: 11.5, fontWeight: 500, letterSpacing: '0.02em' },
  },
  magazine: {
    shell: (t) => ({ background: t.navBg, borderBottom: `1px solid ${t.line}` }),
    brandFont: "'Instrument Serif', Georgia, serif",
    brandSize: 22,
    brandWeight: 400,
    link: { fontSize: 10.5, fontWeight: 600, letterSpacing: '0.22em', textTransform: 'uppercase' },
  },
  draft: {
    shell: (t) => ({ background: t.navBg, borderBottom: `1px solid ${t.line}` }),
    brandFont: "'JetBrains Mono', monospace",
    brandSize: 12,
    brandWeight: 500,
    link: { fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase' },
  },
}

export const NAV_VARIANTS = Object.keys(NAV_VARIANT)

/**
 * The nav every premium template shares. Behaviour is identical everywhere (it
 * sticks, it highlights, it collapses to a menu, it never touches app routing);
 * the skin differs per template so they don't look like one design recoloured.
 */
export function NavBar({
  variant = 'bar',
  t,
  name,
  logo,
  sections,
  active,
  goTo,
  compact,
  menuOpen,
  setMenuOpen,
  onContact,
  stickyTop = '0px',
  navH = 64,
  gutter = 24,
  ctaLabel = 'Say hello',
  ctaIcon: CtaIcon = null,
}) {
  const v = NAV_VARIANT[variant] || NAV_VARIANT.bar
  const mark = (name || 'Y').trim().charAt(0).toUpperCase()

  const linkStyle = (id) => ({
    ...v.link,
    color: active === id ? t.accent : t.ink,
    opacity: active === id ? 1 : 0.62,
  })

  return (
    <header className="pgp-nav" style={{ top: stickyTop, ...v.shell(t) }}>
      <div
        style={{
          maxWidth: 1160,
          margin: '0 auto',
          height: navH,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: `0 ${gutter}px`,
        }}
      >
        <button
          onClick={() => goTo('hero')}
          style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}
          aria-label="Back to the top"
        >
          {logo ? (
            <img
              src={logo}
              alt=""
              style={{ width: 28, height: 28, borderRadius: 8, objectFit: 'contain', flexShrink: 0 }}
            />
          ) : (
            <span
              aria-hidden="true"
              style={{
                width: 28,
                height: 28,
                borderRadius: variant === 'console' || variant === 'draft' ? 4 : 9,
                display: 'grid',
                placeItems: 'center',
                background: `rgba(${t.accentRgb},0.14)`,
                border: `1px solid rgba(${t.accentRgb},0.42)`,
                color: t.accent,
                fontFamily: v.brandFont,
                fontSize: 13,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {mark}
            </span>
          )}
          <span
            style={{
              fontFamily: v.brandFont,
              fontSize: v.brandSize,
              fontWeight: v.brandWeight,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {name}
          </span>
        </button>

        {!compact && (
          <nav style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => goTo(s.id)}
                className="pgp-navlink"
                data-active={active === s.id ? 'true' : 'false'}
                style={linkStyle(s.id)}
              >
                {s.label}
              </button>
            ))}
          </nav>
        )}

        {compact ? (
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            style={{
              width: 40,
              height: 40,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 999,
              border: `1px solid ${t.line}`,
              color: t.ink,
              flexShrink: 0,
            }}
          >
            {menuOpen ? <X size={17} /> : <Menu size={17} />}
          </button>
        ) : (
          <button
            onClick={onContact}
            className="pgp-btn pgp-btn-primary"
            data-pg-cta
            style={{ flexShrink: 0 }}
          >
            {CtaIcon ? <CtaIcon size={14} /> : null} {ctaLabel}
          </button>
        )}
      </div>

      {compact && menuOpen && (
        <div
          style={{
            borderTop: `1px solid ${t.faint}`,
            padding: `4px ${gutter}px 14px`,
            maxHeight: '56vh',
            overflowY: 'auto',
            background: t.navBg,
          }}
        >
          {sections.map((s) => (
            <button
              key={s.id}
              onClick={() => goTo(s.id)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '13px 0',
                ...v.link,
                color: active === s.id ? t.accent : t.ink,
                borderBottom: `1px solid ${t.faint}`,
              }}
            >
              {s.label}
            </button>
          ))}
          <button
            onClick={onContact}
            className="pgp-btn pgp-btn-primary"
            style={{ marginTop: 14, width: '100%' }}
          >
            {CtaIcon ? <CtaIcon size={14} /> : null} {ctaLabel}
          </button>
        </div>
      )}
    </header>
  )
}
