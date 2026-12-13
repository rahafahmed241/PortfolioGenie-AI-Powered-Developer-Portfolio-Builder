import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  ArrowDown, ArrowUpRight, Atom, Braces, Briefcase, Cloud, Code2, Cpu, Database,
  ExternalLink, GitBranch, Github, Globe, GraduationCap, Hexagon, Layers, Linkedin,
  Mail, MapPin, Menu, Palette, Quote, Terminal, X,
} from 'lucide-react'
import { readableOn } from '../ui'

/* ── helpers ───────────────────────────────────────── */

function hexToRgb(hex) {
  const h = (hex || '#000').replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ]
}

/** Skill name → a fitting glyph. Falls back to a generic code mark. */
const SKILL_ICONS = [
  [/react|vue|svelte|angular|next|remix|astro/i, Atom],
  [/node|express|deno|bun/i, Hexagon],
  [/python|torch|tensor|pandas|numpy|data|ml|ai\b/i, Cpu],
  [/typescript|javascript|java\b|golang|\bgo\b|rust|c\+\+|c#|swift|kotlin|php|ruby/i, Braces],
  [/sql|postgres|mysql|mongo|redis|supabase|database|sqlite/i, Database],
  [/aws|azure|gcp|cloud|docker|kubernetes|devops|terraform|serverless/i, Cloud],
  [/figma|design|\bux\b|\bui\b|css|tailwind|motion|sketch/i, Palette],
  [/git|github|ci\b|cd\b/i, GitBranch],
  [/terminal|shell|linux|bash/i, Terminal],
  [/layer|system|architecture/i, Layers],
]

function iconFor(skill) {
  for (const [re, Icon] of SKILL_ICONS) if (re.test(skill)) return Icon
  return Code2
}

/** Where the floating skill marks sit around the ring. Kept close in so a
 *  320px screen never has to scroll sideways. */
const FLOAT_SPOTS = [
  { top: '-4%', left: '-12%', delay: '0s', dur: '7.5s' },
  { top: '16%', right: '-14%', delay: '1.1s', dur: '8.6s' },
  { bottom: '14%', left: '-14%', delay: '2.2s', dur: '9.2s' },
  { top: '2%', right: '-4%', delay: '0.6s', dur: '8s' },
  { bottom: '-2%', right: '-11%', delay: '1.7s', dur: '7s' },
  { bottom: '26%', left: '-6%', delay: '2.8s', dur: '9.8s' },
]

function useElemWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver((entries) => setW(entries[0].contentRect.width))
    ro.observe(el)
    setW(el.getBoundingClientRect().width)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/* Section chrome lives at module scope so React sees the same component type on
   every render — a component defined inside the page would remount the whole
   section each time the nav highlight moved. */
function PgsHead({ label, index, tokens }) {
  const { H2, accent, accentRgb, ink } = tokens
  return (
    <div style={{ textAlign: 'center', marginBottom: tokens.compact ? 24 : 38 }}>
      <div
        className="pgp-eyebrow"
        style={{
          color: accent,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          opacity: 0.9,
        }}
      >
        <span style={{ width: 22, height: 1, background: `rgba(${accentRgb},0.5)` }} />
        {index ? <span>{index}</span> : null}
        <span>{label}</span>
        <span style={{ width: 22, height: 1, background: `rgba(${accentRgb},0.5)` }} />
      </div>
      <h2 className="pgp-serif" style={{ fontSize: H2, margin: '10px 0 0', color: ink, lineHeight: 1.1 }}>
        {label}
      </h2>
    </div>
  )
}

function PgsSection({ id, index, label, children, tokens, register, last }) {
  const { GUTTER, SEC_PAD, scrollPad, faint } = tokens
  return (
    <section
      ref={(el) => register(id, el)}
      data-pgid={id}
      style={{
        padding: SEC_PAD,
        paddingLeft: GUTTER,
        paddingRight: GUTTER,
        scrollMarginTop: scrollPad,
        borderTop: `1px solid ${faint}`,
        borderBottom: last ? `1px solid ${faint}` : 'none',
      }}
    >
      <div style={{ maxWidth: 980, margin: '0 auto' }}>
        {label ? <PgsHead label={label} index={index} tokens={tokens} /> : null}
        {children}
      </div>
    </section>
  )
}

/* ── the template ──────────────────────────────────── */

export default function CenterStage({
  data,
  colors,
  logo,
  fluid = false,
  onContact,
  stickyTop = '0px',
}) {
  const d = data || {}
  const [rootRef, width] = useElemWidth()
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')

  // Type and spacing follow the room the template actually has, not the browser
  // window — so it reads correctly on a phone, inside a phone-shaped preview and
  // on a wide desktop. In the scaled 1000px canvas it always draws at full size.
  const compact = fluid && width > 0 && width < 720
  const mid = fluid && width >= 720 && width < 1040

  const bg = colors?.bg || '#08080D'
  const accent = colors?.accent || '#B8FF3C'
  const primary = colors?.primary || '#F2EFE4'
  const ink = readableOn(bg)
  const onAccent = readableOn(accent)
  const inkRgb = hexToRgb(ink).join(',')
  const accentRgb = hexToRgb(accent).join(',')
  const navBg = /^#[0-9a-f]{6}$/i.test(bg) ? `${bg}e6` : bg

  const skills = (d.skills || []).filter(Boolean)
  const projects = (d.projects || []).filter((p) => p && p.name)
  const experience = (d.experience || []).filter((e) => e && (e.role || e.company))
  const education = (d.education || []).filter((e) => e && e.school)
  const testimonials = (d.testimonials || []).filter((t) => t && t.quote)
  const links = d.links || {}
  const portrait = d.photo || d.avatar || logo || ''

  const showEmail = !!d.showEmail && !!links.email
  const showPhone = !!d.showPhone && !!d.phone
  const hasLinks = showEmail || showPhone || links.github || links.linkedin || links.website || d.location

  const [active, setActive] = useState('hero')
  const [menuOpen, setMenuOpen] = useState(false)
  const sectionRefs = useRef({})

  const navH = compact ? 56 : 64
  const scrollPad = `calc(${stickyTop} + ${navH}px)`

  const sections = useMemo(
    () =>
      [
        { id: 'about', label: 'About', show: !!d.bio },
        { id: 'skills', label: 'Skills', show: skills.length > 0 },
        { id: 'projects', label: 'Projects', show: projects.length > 0 },
        { id: 'experience', label: 'Experience', show: experience.length > 0 },
        { id: 'education', label: 'Education', show: education.length > 0 },
        { id: 'words', label: 'Kind words', show: testimonials.length > 0 },
        { id: 'contact', label: 'Contact', show: true },
      ].filter((s) => s.show),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.bio, skills.length, projects.length, experience.length, education.length, testimonials.length],
  )
  const sectionKey = sections.map((s) => s.id).join(',')

  /* Keep the nav highlight in step with whatever is on screen. Listens on the
     nearest scroll container, so it works in the app, in the preview sheet and on
     the published page alike. */
  useEffect(() => {
    const first =
      sectionRefs.current.about || sectionRefs.current.skills || sectionRefs.current.projects || sectionRefs.current.contact
    if (!first) return

    let node = first.parentElement
    while (node && node !== document.body && node !== document.documentElement) {
      const st = getComputedStyle(node)
      if (/(auto|scroll)/.test(st.overflowY) && node.scrollHeight > node.clientHeight + 4) break
      node = node.parentElement
    }
    const scroller = node && node !== document.body && node !== document.documentElement ? node : null
    const target = scroller || window

    function measure() {
      const base = scroller ? scroller.getBoundingClientRect().top : 0
      let current = 'hero'
      for (const s of sections) {
        const el = sectionRefs.current[s.id]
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
  }, [sectionKey, navH])

  function register(id, el) {
    sectionRefs.current[id] = el
  }

  function goTo(id) {
    setMenuOpen(false)
    // Only a real, scrollable page is navigable. Inside a scaled preview canvas
    // there is nothing to scroll, so a click must not scroll the app instead.
    if (!fluid) return
    const el = sectionRefs.current[id]
    if (!el) return
    setActive(id)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }

  function contact() {
    if (onContact) {
      onContact()
      return
    }
    goTo('contact')
  }

  /* ── scale ── */
  const H1 = compact ? 42 : mid ? 62 : 84
  const H2 = compact ? 26 : mid ? 32 : 38
  const BODY = compact ? 14.5 : 15.5
  const GUTTER = compact ? 20 : mid ? 32 : 60
  const SEC_PAD = compact ? '52px 0' : mid ? '76px 0' : '96px 0'
  const ring = compact ? 172 : mid ? 212 : 250

  const muted = `rgba(${inkRgb}, 0.62)`
  const faint = `rgba(${inkRgb}, 0.10)`
  const softLine = `rgba(${inkRgb}, 0.16)`

  const tokens = { H2, GUTTER, SEC_PAD, scrollPad, faint, accent, accentRgb, ink, compact }

  const vars = {
    '--pg-bg': bg,
    '--pg-ink': ink,
    '--pg-accent': accent,
    '--pg-primary': primary,
    '--pg-ink-rgb': inkRgb,
    '--pg-accent-rgb': accentRgb,
    '--pg-on-accent': onAccent,
    '--pg-plate': `rgba(${inkRgb}, 0.06)`,
  }

  return (
    <div ref={rootRef} className="pgp-root" style={{ ...vars, background: bg, color: ink, minHeight: '100%' }}>
      {/* ── nav ── */}
      <header
        className="pgp-nav"
        style={{
          top: stickyTop,
          background: navBg,
          borderBottom: `1px solid ${faint}`,
          paddingLeft: GUTTER,
          paddingRight: GUTTER,
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: '0 auto',
            height: navH,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <button onClick={() => goTo('hero')} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }} aria-label="Back to the top">
            <span
              style={{
                width: 30,
                height: 30,
                borderRadius: 10,
                display: 'grid',
                placeItems: 'center',
                background: `rgba(${accentRgb}, 0.14)`,
                border: `1px solid rgba(${accentRgb}, 0.4)`,
                color: accent,
                fontFamily: "'Instrument Serif', Georgia, serif",
                fontSize: 15,
                flexShrink: 0,
              }}
            >
              {(d.name || 'You').trim().charAt(0).toUpperCase()}
            </span>
            <span
              className="pgp-serif"
              style={{
                fontSize: 17,
                letterSpacing: '-0.01em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {d.name || 'Your Name'}
            </span>
          </button>

          {!compact && (
            <nav style={{ display: 'flex', alignItems: 'center', gap: mid ? 16 : 24 }}>
              {sections.map((s) => (
                <button
                  key={s.id}
                  onClick={() => goTo(s.id)}
                  className="pgp-navlink"
                  data-active={active === s.id ? 'true' : 'false'}
                  style={{ color: ink }}
                >
                  {s.label}
                </button>
              ))}
            </nav>
          )}

          {compact ? (
            <button
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              style={{
                width: 40,
                height: 40,
                display: 'grid',
                placeItems: 'center',
                borderRadius: 999,
                border: `1px solid ${softLine}`,
                color: ink,
                flexShrink: 0,
              }}
            >
              {menuOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          ) : (
            <button onClick={contact} className="pgp-btn pgp-btn-primary" style={{ flexShrink: 0 }} data-pg-cta>
              <Mail size={14} /> Say hello
            </button>
          )}
        </div>

        {/* phone menu */}
        {compact && menuOpen && (
          <div style={{ borderTop: `1px solid ${faint}`, paddingBottom: 14, maxHeight: '58vh', overflowY: 'auto' }}>
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => goTo(s.id)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '13px 2px',
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: active === s.id ? accent : ink,
                  borderBottom: `1px solid ${faint}`,
                }}
              >
                {s.label}
              </button>
            ))}
            <button onClick={contact} className="pgp-btn pgp-btn-primary" style={{ marginTop: 14, width: '100%' }}>
              <Mail size={14} /> Say hello
            </button>
          </div>
        )}
      </header>

      {/* ── hero ── */}
      <section
        ref={(el) => register('hero', el)}
        id={`${uid}-hero`}
        style={{
          position: 'relative',
          textAlign: 'center',
          padding: compact ? '26px 20px 44px' : mid ? '48px 32px 72px' : '64px 60px 88px',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(58% 42% at 50% 26%, rgba(${accentRgb},0.13), transparent 72%)`,
            pointerEvents: 'none',
          }}
        />

        <div style={{ position: 'relative', width: ring, height: ring, margin: '0 auto' }} className="pgp-in">
          <div
            aria-hidden="true"
            className="pgp-glow"
            style={{
              position: 'absolute',
              inset: '-22%',
              borderRadius: 999,
              background: `radial-gradient(circle, rgba(${accentRgb},0.28), transparent 62%)`,
              filter: 'blur(14px)',
            }}
          />
          <div className="pgp-ring" style={{ position: 'absolute', inset: 0 }}>
            <div
              className="pgp-ring-inner"
              style={{ position: 'absolute', inset: 9, background: `rgba(${inkRgb},0.05)` }}
            >
              {portrait ? (
                <img
                  src={portrait}
                  alt={d.name || 'Portrait'}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: d.photo || d.avatar ? 'cover' : 'contain',
                    padding: d.photo || d.avatar ? 0 : '16%',
                  }}
                />
              ) : (
                <span className="pgp-serif" style={{ fontSize: ring * 0.34, color: ink, opacity: 0.92, lineHeight: 1 }}>
                  {(d.name || 'You')
                    .split(/\s+/)
                    .map((w) => w[0])
                    .filter(Boolean)
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </span>
              )}
            </div>
          </div>

          {!compact &&
            skills.slice(0, 6).map((skill, i) => {
              const Icon = iconFor(skill)
              const spot = FLOAT_SPOTS[i % FLOAT_SPOTS.length]
              return (
                <span
                  key={`${skill}-${i}`}
                  title={skill}
                  className="pgp-float"
                  style={{
                    position: 'absolute',
                    ...spot,
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    display: 'grid',
                    placeItems: 'center',
                    background: `linear-gradient(160deg, rgba(${inkRgb},0.14), rgba(${inkRgb},0.04))`,
                    border: `1px solid ${softLine}`,
                    color: accent,
                    boxShadow: '0 12px 30px -18px rgba(0,0,0,0.8)',
                    animationDelay: spot.delay,
                    animationDuration: spot.dur,
                  }}
                >
                  <Icon size={17} />
                </span>
              )
            })}
        </div>

        <div className="pgp-in" style={{ animationDelay: '70ms', marginTop: compact ? 26 : 34 }}>
          <div className="pgp-eyebrow" style={{ color: accent }}>
            {[d.specialty, d.level].filter(Boolean).join(' · ') || 'Portfolio'}
          </div>
          <h1
            className="pgp-serif"
            style={{
              fontSize: H1,
              lineHeight: 1.02,
              margin: '14px 0 0',
              letterSpacing: '-0.02em',
              color: ink,
              overflowWrap: 'break-word',
            }}
          >
            {d.name || 'Your Name'}
          </h1>
          <p style={{ marginTop: 14, fontSize: compact ? 15 : 17, color: muted, lineHeight: 1.6 }}>
            {d.title || 'Your Title'}
            {d.location ? ` — ${d.location}` : ''}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: compact ? 22 : 28 }}>
            {projects.length > 0 && (
              <button onClick={() => goTo('projects')} className="pgp-btn pgp-btn-primary">
                See the work <ArrowUpRight size={15} />
              </button>
            )}
            <button onClick={contact} className="pgp-btn pgp-btn-ghost">
              {onContact ? 'Contact me' : 'Get in touch'}
            </button>
          </div>
        </div>

        {!compact && (
          <div className="pgp-float" style={{ marginTop: 40, color: muted, display: 'grid', placeItems: 'center', gap: 6 }}>
            <span className="pgp-eyebrow">Scroll</span>
            <ArrowDown size={15} />
          </div>
        )}
      </section>

      {/* ── about ── */}
      {d.bio ? (
        <PgsSection id="about" index="01" label="About" tokens={tokens} register={register}>
          <p
            style={{
              fontSize: compact ? 16 : 19,
              lineHeight: 1.75,
              color: `rgba(${inkRgb}, 0.86)`,
              maxWidth: 720,
              margin: '0 auto',
              textAlign: 'center',
              overflowWrap: 'break-word',
            }}
          >
            {d.bio}
          </p>

          {hasLinks && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: compact ? 8 : 12,
                marginTop: compact ? 22 : 30,
              }}
            >
              {links.github && (
                <a href={links.github} target="_blank" rel="noreferrer" className="pgp-chip" style={{ color: ink }}>
                  <Github size={13} /> GitHub
                </a>
              )}
              {links.linkedin && (
                <a href={links.linkedin} target="_blank" rel="noreferrer" className="pgp-chip" style={{ color: ink }}>
                  <Linkedin size={13} /> LinkedIn
                </a>
              )}
              {links.website && (
                <a href={links.website} target="_blank" rel="noreferrer" className="pgp-chip" style={{ color: ink }}>
                  <Globe size={13} /> {links.website.replace(/^https?:\/\/(www\.)?/, '')}
                </a>
              )}
              {showEmail && (
                <a href={`mailto:${links.email}`} className="pgp-chip" style={{ color: ink }}>
                  <Mail size={13} /> {links.email}
                </a>
              )}
              {showPhone && (
                <a href={`tel:${String(d.phone).replace(/\s+/g, '')}`} className="pgp-chip" style={{ color: ink }}>
                  {d.phone}
                </a>
              )}
              {d.location && (
                <span className="pgp-chip" style={{ color: muted }}>
                  <MapPin size={13} /> {d.location}
                </span>
              )}
            </div>
          )}
        </PgsSection>
      ) : null}

      {/* ── skills ── */}
      {skills.length > 0 && (
        <PgsSection id="skills" index="02" label="Skills" tokens={tokens} register={register}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? 8 : 10, justifyContent: 'center' }}>
            {skills.map((s) => (
              <span
                key={s}
                className="pgp-chip"
                style={{
                  fontSize: compact ? 12 : 12.5,
                  padding: compact ? '.38rem .8rem' : '.45rem .95rem',
                  color: ink,
                  background: `rgba(${inkRgb},0.03)`,
                  overflowWrap: 'anywhere',
                }}
              >
                {s}
              </span>
            ))}
          </div>
        </PgsSection>
      )}

      {/* ── projects ── */}
      {projects.length > 0 && (
        <PgsSection id="projects" index="03" label="Selected work" tokens={tokens} register={register}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: compact ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
              gap: compact ? 14 : 18,
            }}
          >
            {projects.map((p, i) => (
              <article
                key={p.id || `${p.name}-${i}`}
                className="pgp-card"
                style={{
                  border: `1px solid ${softLine}`,
                  borderRadius: 18,
                  padding: compact ? 18 : 22,
                  background: `linear-gradient(170deg, rgba(${inkRgb},0.06), rgba(${inkRgb},0.015))`,
                  minWidth: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span className="pgp-serif" style={{ fontSize: 13, color: accent, letterSpacing: '0.1em', flexShrink: 0 }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3 className="pgp-serif" style={{ fontSize: compact ? 21 : 24, margin: 0, lineHeight: 1.2, overflowWrap: 'break-word' }}>
                    {p.name}
                  </h3>
                </div>
                {p.description && (
                  <p style={{ margin: '10px 0 0', fontSize: 13.5, lineHeight: 1.7, color: muted }}>{p.description}</p>
                )}
                {!!(p.tech || []).length && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
                    {p.tech.map((t) => (
                      <span
                        key={t}
                        style={{
                          fontSize: 10.5,
                          padding: '.2rem .55rem',
                          borderRadius: 999,
                          border: `1px solid ${faint}`,
                          color: muted,
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {(p.url || p.repo) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 16 }}>
                    {p.url && (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 600, color: accent }}
                      >
                        Visit project <ExternalLink size={12} />
                      </a>
                    )}
                    {p.repo && (
                      <a
                        href={p.repo}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 600, color: muted }}
                      >
                        <Github size={12} /> Source
                      </a>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        </PgsSection>
      )}

      {/* ── experience ── */}
      {experience.length > 0 && (
        <PgsSection id="experience" index="04" label="Experience" tokens={tokens} register={register}>
          <div style={{ display: 'grid', gap: compact ? 18 : 22 }}>
            {experience.map((e, i) => (
              <div
                key={e.id || `${e.company}-${i}`}
                style={{
                  display: 'flex',
                  flexDirection: compact ? 'column' : 'row',
                  gap: compact ? 6 : 24,
                  alignItems: compact ? 'flex-start' : 'baseline',
                  borderTop: i ? `1px solid ${faint}` : 'none',
                  paddingTop: i ? (compact ? 16 : 22) : 0,
                  minWidth: 0,
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Briefcase size={13} style={{ color: accent, flexShrink: 0 }} />
                    <span style={{ fontSize: compact ? 15.5 : 17, fontWeight: 600, overflowWrap: 'break-word' }}>
                      {e.role || e.company}
                    </span>
                    {e.role && e.company ? (
                      <span style={{ fontSize: compact ? 15.5 : 17, color: muted }}>· {e.company}</span>
                    ) : null}
                  </div>
                  {e.description && (
                    <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.7, color: muted }}>{e.description}</p>
                  )}
                </div>
                {e.period && (
                  <span
                    style={{
                      fontSize: 11,
                      letterSpacing: '0.14em',
                      textTransform: 'uppercase',
                      color: `rgba(${inkRgb},0.5)`,
                      flexShrink: 0,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {e.period}
                  </span>
                )}
              </div>
            ))}
          </div>
        </PgsSection>
      )}

      {/* ── education ── */}
      {education.length > 0 && (
        <PgsSection id="education" index="05" label="Education" tokens={tokens} register={register}>
          <div style={{ display: 'grid', gap: compact ? 14 : 18 }}>
            {education.map((e, i) => (
              <div
                key={`${e.school}-${i}`}
                style={{
                  display: 'flex',
                  flexDirection: compact ? 'column' : 'row',
                  gap: compact ? 4 : 20,
                  alignItems: compact ? 'flex-start' : 'baseline',
                  justifyContent: 'space-between',
                  minWidth: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
                  <GraduationCap size={13} style={{ color: accent, flexShrink: 0 }} />
                  <span style={{ fontSize: compact ? 15 : 16, fontWeight: 600, overflowWrap: 'break-word' }}>{e.school}</span>
                  {e.degree && <span style={{ fontSize: compact ? 14 : 15, color: muted }}>· {e.degree}</span>}
                </div>
                {e.period && (
                  <span
                    style={{
                      fontSize: 11,
                      letterSpacing: '0.14em',
                      textTransform: 'uppercase',
                      color: `rgba(${inkRgb},0.5)`,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {e.period}
                  </span>
                )}
              </div>
            ))}
          </div>
        </PgsSection>
      )}

      {/* ── kind words ── */}
      {testimonials.length > 0 && (
        <PgsSection id="words" index="06" label="Kind words" tokens={tokens} register={register}>
          <div style={{ display: 'grid', gridTemplateColumns: compact ? 'minmax(0,1fr)' : 'repeat(2, minmax(0,1fr))', gap: 14 }}>
            {testimonials.map((t, i) => (
              <blockquote
                key={i}
                className="pgp-card"
                style={{
                  margin: 0,
                  border: `1px solid ${softLine}`,
                  borderRadius: 18,
                  padding: compact ? 18 : 22,
                  background: `rgba(${inkRgb},0.04)`,
                  minWidth: 0,
                }}
              >
                <Quote size={16} style={{ color: accent, opacity: 0.8 }} />
                <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.7, color: `rgba(${inkRgb},0.82)`, fontStyle: 'italic' }}>
                  {t.quote}
                </p>
                {t.author && <div style={{ marginTop: 10, fontSize: 11.5, color: muted }}>{t.author}</div>}
              </blockquote>
            ))}
          </div>
        </PgsSection>
      )}

      {/* ── contact ── */}
      <PgsSection
        id="contact"
        index={String(sections.length).padStart(2, '0')}
        label="Contact"
        tokens={tokens}
        register={register}
        last
      >
        <div style={{ textAlign: 'center' }}>
          <p className="pgp-serif" style={{ fontSize: compact ? 26 : mid ? 32 : 38, lineHeight: 1.2, margin: 0, color: ink }}>
            Let’s build something worth showing.
          </p>
          <p style={{ margin: '12px auto 0', fontSize: BODY, color: muted, maxWidth: 460, lineHeight: 1.7 }}>
            {onContact
              ? 'A message reaches my dashboard directly — no address published, no mail client needed.'
              : 'Reach out through any of the links below.'}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 24 }}>
            {onContact && (
              <button onClick={onContact} className="pgp-btn pgp-btn-primary">
                <Mail size={15} /> Send a message
              </button>
            )}
            {showEmail && (
              <a href={`mailto:${links.email}`} className="pgp-btn pgp-btn-ghost">
                {links.email}
              </a>
            )}
            {showPhone && (
              <a href={`tel:${String(d.phone).replace(/\s+/g, '')}`} className="pgp-btn pgp-btn-ghost">
                {d.phone}
              </a>
            )}
            {links.website && (
              <a href={links.website} target="_blank" rel="noreferrer" className="pgp-btn pgp-btn-ghost">
                {links.website.replace(/^https?:\/\/(www\.)?/, '')} <ArrowUpRight size={14} />
              </a>
            )}
            {links.github && (
              <a href={links.github} target="_blank" rel="noreferrer" className="pgp-btn pgp-btn-ghost">
                <Github size={14} /> GitHub
              </a>
            )}
            {links.linkedin && (
              <a href={links.linkedin} target="_blank" rel="noreferrer" className="pgp-btn pgp-btn-ghost">
                <Linkedin size={14} /> LinkedIn
              </a>
            )}
          </div>

          {!showEmail && (
            <p style={{ marginTop: 18, fontSize: 11.5, color: `rgba(${inkRgb},0.4)`, lineHeight: 1.6 }}>
              Email and phone stay private unless the owner chooses to show them.
            </p>
          )}
        </div>
      </PgsSection>

      <footer
        style={{
          padding: compact ? '20px 20px 28px' : '26px 60px 34px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 10.5,
          color: `rgba(${inkRgb},0.42)`,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
        }}
      >
        <span>{d.name || 'Your Name'}</span>
        <span>{new Date().getFullYear()}</span>
      </footer>
    </div>
  )
}
