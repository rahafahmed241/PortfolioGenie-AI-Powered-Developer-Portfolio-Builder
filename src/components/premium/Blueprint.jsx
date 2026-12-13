import { useMemo } from 'react'
import { ArrowUpRight, Github, Globe, Linkedin, Mail, MapPin, Phone, Ruler } from 'lucide-react'
import {
  NavBar, Reveal, buildSections, githubHandle, linkedinHandle, normalize, palette,
  prettyUrl, useElemWidth, useSectionNav,
} from './shared'

/* ── drafting chrome ────────────────────────────────── */

function Plate({ children, t, style }) {
  return (
    <div
      style={{
        position: 'relative',
        border: `1px solid ${t.line}`,
        borderRadius: 4,
        background: 'transparent',
        ...style,
      }}
    >
      {children}
    </div>
  )
}

function Sheet({ id, register, t, index, label, children, note }) {
  return (
    <section
      ref={(el) => register(id, el)}
      data-pgid={id}
      style={{
        padding: t.pad,
        scrollMarginTop: t.scrollPad,
        borderTop: `1px solid ${t.line}`,
      }}
    >
      <div style={{ maxWidth: 1060, margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: t.compact ? 20 : 28,
            fontFamily: t.mono,
            fontSize: 10,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: t.dim,
          }}
        >
          <span
            style={{
              border: `1px solid ${t.line}`,
              borderRadius: 3,
              padding: '2px 6px',
              color: t.accent,
            }}
          >
            {index}
          </span>
          <span>{label}</span>
          {note ? <span style={{ color: t.dim, opacity: 0.8 }}>{note}</span> : null}
          <span style={{ flex: 1, height: 1, background: t.line }} />
          <Ruler size={12} style={{ opacity: 0.5 }} />
        </div>
        {children}
      </div>
    </section>
  )
}

function SpecRow({ t, label, value, last }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 12,
        alignItems: 'baseline',
        padding: '7px 0',
        borderBottom: last ? 'none' : `1px dotted ${t.line}`,
        fontFamily: t.mono,
        fontSize: 10.5,
      }}
    >
      <span style={{ color: t.dim, minWidth: 72, letterSpacing: '0.1em', textTransform: 'uppercase' }}>{label}</span>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{value}</span>
    </div>
  )
}

export default function Blueprint({
  data, colors, logo, fluid = false, onContact, stickyTop = '0px',
}) {
  const d = useMemo(() => normalize(data), [data])
  const t0 = useMemo(() => palette(colors), [colors])
  const [rootRef, width] = useElemWidth()

  const compact = fluid && width > 0 && width < 760
  const mid = fluid && width >= 760 && width < 1080
  const navH = compact ? 54 : 60
  const gutter = compact ? 16 : mid ? 30 : 52
  const sections = useMemo(() => buildSections(d), [d])
  const { active, menuOpen, setMenuOpen, register, goTo } = useSectionNav({ sections, navH, fluid })

  const mono = "'JetBrains Mono', monospace"
  const t = {
    ...t0,
    compact,
    mid,
    gutter,
    mono,
    pad: compact ? `44px ${gutter}px` : mid ? `66px ${gutter}px` : `86px ${gutter}px`,
    scrollPad: `calc(${stickyTop} + ${navH}px)`,
  }

  function contact() {
    if (onContact) {
      onContact()
      return
    }
    goTo('contact')
  }

  return (
    <div
      ref={rootRef}
      className="pgp-root"
      style={{
        ...t0.vars,
        background: t.bg,
        color: t.ink,
        minHeight: '100%',
        backgroundImage: `linear-gradient(rgba(${t.inkRgb},0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(${t.inkRgb},0.055) 1px, transparent 1px)`,
        backgroundSize: '26px 26px',
      }}
    >
      <NavBar
        variant="draft"
        t={t}
        name={d.name}
        logo={logo}
        sections={sections}
        active={active}
        goTo={goTo}
        compact={compact}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        onContact={contact}
        stickyTop={stickyTop}
        navH={navH}
        gutter={gutter}
        ctaLabel="Contact"
        ctaIcon={Mail}
      />

      {/* ── hero: title block + spec sheet ── */}
      <section
        ref={(el) => register('hero', el)}
        style={{ padding: compact ? `24px 14px 0` : `48px ${gutter}px 0` }}
      >
        <div style={{ maxWidth: 1060, margin: '0 auto' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: compact ? '1fr' : '1.45fr 1fr',
              gap: compact ? 12 : 18,
              alignItems: 'stretch',
            }}
          >
            <Plate t={t} style={{ padding: compact ? '18px 16px' : '30px 32px', background: t.bg }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontFamily: mono, fontSize: 9.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: t.dim, marginBottom: compact ? 16 : 22, flexWrap: 'wrap' }}>
                <span>Drawing 01</span>
                <span style={{ color: t.accent }}>{d.specialty || 'Portfolio'}</span>
                <span>{d.level || '—'}</span>
              </div>

              <h1
                style={{
                  margin: 0,
                  fontFamily: "'Space Grotesk', 'Inter', sans-serif",
                  fontSize: compact ? 30 : mid ? 46 : 58,
                  lineHeight: 1.02,
                  letterSpacing: '-0.035em',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  overflowWrap: 'break-word',
                }}
              >
                {d.name}
              </h1>

              {d.title && (
                <div style={{ marginTop: 8, fontFamily: mono, fontSize: compact ? 12 : 13, color: t.accent, letterSpacing: '0.02em' }}>
                  {d.title}
                </div>
              )}

              {d.bio && (
                <p style={{ margin: '16px 0 0', fontSize: compact ? 13 : 14, lineHeight: 1.8, color: t.muted, maxWidth: 560 }}>
                  {d.bio}
                </p>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, marginTop: 20 }}>
                <button
                  onClick={contact}
                  className="pgp-btn pgp-btn-primary"
                  style={{ borderRadius: 4, fontFamily: mono, fontSize: 11.5, letterSpacing: '0.04em' }}
                >
                  <Mail size={13} /> open contact
                </button>
                {d.github && (
                  <a
                    href={d.github}
                    target="_blank"
                    rel="noreferrer"
                    className="pgp-btn pgp-btn-ghost"
                    style={{ borderRadius: 4, fontFamily: mono, fontSize: 11.5 }}
                  >
                    <Github size={13} /> {githubHandle(d.github)}
                  </a>
                )}
              </div>
            </Plate>

            <Plate t={t} style={{ padding: compact ? '16px' : '22px 24px', background: `rgba(${t.inkRgb},0.03)` }}>
              <div style={{ fontFamily: mono, fontSize: 9.5, letterSpacing: '0.2em', textTransform: 'uppercase', color: t.dim, marginBottom: 10 }}>
                Spec sheet
              </div>
              {d.title && <SpecRow t={t} label="Role" value={d.title} />}
              {d.specialty && <SpecRow t={t} label="Field" value={d.specialty} />}
              {d.level && <SpecRow t={t} label="Level" value={d.level} />}
              {d.location && <SpecRow t={t} label="Based" value={d.location} />}
              <SpecRow t={t} label="Stack" value={`${d.skills.length} listed`} />
              <SpecRow t={t} label="Projects" value={`${d.projects.length} shipped`} last />
              <div style={{ marginTop: 12, fontFamily: mono, fontSize: 9.5, color: t.dim, letterSpacing: '0.12em' }}>
                SCALE 1:1 · REV {new Date().getFullYear()}
              </div>
            </Plate>
          </div>
        </div>
      </section>

      {/* ── about ── */}
      {d.bio && (
        <Sheet id="about" register={register} t={t} index="02" label="About">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: compact ? '1fr' : '240px 1fr',
              gap: compact ? 14 : 30,
            }}
          >
            <Plate t={t} style={{ padding: '14px 16px', background: `rgba(${t.inkRgb},0.03)` }}>
              <div style={{ fontFamily: mono, fontSize: 9.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: t.dim, marginBottom: 8 }}>
                Notes
              </div>
              {d.location && <SpecRow t={t} label="City" value={d.location} />}
              {d.email && <SpecRow t={t} label="Email" value={d.email} />}
              {d.phone && <SpecRow t={t} label="Phone" value={d.phone} />}
              {d.website && <SpecRow t={t} label="Web" value={prettyUrl(d.website)} last />}
              {!d.location && !d.email && !d.phone && !d.website && (
                <div style={{ fontFamily: mono, fontSize: 10.5, color: t.dim }}>Private details stay hidden</div>
              )}
            </Plate>
            <Reveal>
              <p style={{ margin: 0, fontSize: compact ? 14 : 16, lineHeight: 1.85, color: t.ink, maxWidth: 680 }}>
                {d.bio}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 16 }}>
                {d.linkedin && (
                  <a href={d.linkedin} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: mono, fontSize: 10.5, color: t.accent }}>
                    <Linkedin size={11} /> {linkedinHandle(d.linkedin)}
                  </a>
                )}
                {d.website && (
                  <a href={d.website} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: mono, fontSize: 10.5, color: t.accent }}>
                    <Globe size={11} /> {prettyUrl(d.website)}
                  </a>
                )}
                {d.location && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: mono, fontSize: 10.5, color: t.dim }}>
                    <MapPin size={11} /> {d.location}
                  </span>
                )}
                {d.phone && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: mono, fontSize: 10.5, color: t.dim }}>
                    <Phone size={11} /> {d.phone}
                  </span>
                )}
              </div>
            </Reveal>
          </div>
        </Sheet>
      )}

      {/* ── skills ── */}
      {d.skills.length > 0 && (
        <Sheet id="skills" register={register} t={t} index="03" label="Capabilities" note={`(${d.skills.length})`}>
          <div
            style={{
              display: 'grid',
              gap: 8,
              gridTemplateColumns: compact ? '1fr 1fr' : mid ? 'repeat(3, 1fr)' : 'repeat(4, 1fr)',
            }}
          >
            {d.skills.map((s, i) => (
              <Reveal key={s} delay={i * 35} y={10}>
                <div
                  className="pgv-lift"
                  style={{
                    border: `1px solid ${t.line}`,
                    borderRadius: 3,
                    padding: compact ? '9px 10px' : '11px 12px',
                    fontFamily: mono,
                    fontSize: compact ? 10.5 : 11.5,
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 7,
                    minWidth: 0,
                  }}
                >
                  <span style={{ color: t.accent, fontSize: 9 }}>{String(i + 1).padStart(2, '0')}</span>
                  <span style={{ overflowWrap: 'anywhere', minWidth: 0 }}>{s}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </Sheet>
      )}

      {/* ── projects ── */}
      {d.projects.length > 0 && (
        <Sheet id="projects" register={register} t={t} index="04" label="Project plates" note={`(${d.projects.length})`}>
          <div
            style={{
              display: 'grid',
              gap: 12,
              gridTemplateColumns: compact ? '1fr' : '1fr 1fr',
            }}
          >
            {d.projects.map((p, i) => (
              <Reveal key={p.id || p.name || i} delay={i * 70}>
                <Plate t={t} style={{ padding: compact ? '15px 14px' : '18px 20px', height: '100%', background: t.bg }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontFamily: mono, fontSize: 9.5, color: t.dim, letterSpacing: '0.16em', marginBottom: 9 }}>
                    <span>PL-{String(i + 1).padStart(2, '0')}</span>
                    <span style={{ color: t.accent }}>{(p.tech || []).length ? `${(p.tech || []).length} parts` : '—'}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: compact ? 16 : 18, fontWeight: 700, letterSpacing: '-0.015em', overflowWrap: 'break-word' }}>
                    {p.name}
                  </h3>
                  {p.description && (
                    <p style={{ margin: '8px 0 0', fontSize: 12.5, lineHeight: 1.8, color: t.muted }}>
                      {p.description}
                    </p>
                  )}
                  {!!(p.tech || []).length && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 12 }}>
                      {p.tech.map((tech) => (
                        <span key={tech} style={{ fontFamily: mono, fontSize: 9.5, border: `1px solid ${t.line}`, borderRadius: 3, padding: '2px 6px', color: t.muted }}>
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                  {(p.url || p.repo) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
                      {p.url && (
                        <a href={p.url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: mono, fontSize: 10.5, color: t.accent }}>
                          Visit project <ArrowUpRight size={11} />
                        </a>
                      )}
                      {p.repo && (
                        <a href={p.repo} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: mono, fontSize: 10.5, color: t.muted }}>
                          <Github size={11} /> source
                        </a>
                      )}
                    </div>
                  )}
                </Plate>
              </Reveal>
            ))}
          </div>
        </Sheet>
      )}

      {/* ── experience ── */}
      {d.experience.length > 0 && (
        <Sheet id="experience" register={register} t={t} index="05" label="Experience">
          <div>
            {d.experience.map((e, i) => (
              <Reveal key={e.id || i} delay={i * 55}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: compact ? '1fr' : '150px 1fr',
                    gap: compact ? 4 : 20,
                    padding: compact ? '13px 0' : '16px 0',
                    borderBottom: `1px solid ${t.line}`,
                  }}
                >
                  <div style={{ fontFamily: mono, fontSize: 10, letterSpacing: '0.12em', color: t.accent, paddingTop: compact ? 0 : 3 }}>
                    {e.period || '—'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: compact ? 14 : 15.5, fontWeight: 600 }}>
                      {e.role}{e.company ? <span style={{ color: t.muted, fontWeight: 400 }}> · {e.company}</span> : null}
                    </div>
                    {e.description && (
                      <p style={{ margin: '5px 0 0', fontSize: 12.5, lineHeight: 1.8, color: t.muted, maxWidth: 660 }}>
                        {e.description}
                      </p>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Sheet>
      )}

      {/* ── education ── */}
      {d.education.length > 0 && (
        <Sheet id="education" register={register} t={t} index="06" label="Education">
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
            {d.education.map((e, i) => (
              <Reveal key={i} delay={i * 50}>
                <Plate t={t} style={{ padding: '13px 15px', height: '100%' }}>
                  <div style={{ fontSize: compact ? 13.5 : 14.5, fontWeight: 600, overflowWrap: 'break-word' }}>{e.school}</div>
                  <div style={{ marginTop: 3, fontFamily: mono, fontSize: 10, color: t.dim, letterSpacing: '0.08em' }}>
                    {[e.degree, e.period].filter(Boolean).join(' · ')}
                  </div>
                </Plate>
              </Reveal>
            ))}
          </div>
        </Sheet>
      )}

      {/* ── kind words ── */}
      {d.testimonials.length > 0 && (
        <Sheet id="words" register={register} t={t} index="07" label="Kind words">
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
            {d.testimonials.map((q, i) => (
              <Reveal key={i} delay={i * 60}>
                <Plate t={t} style={{ padding: '15px 16px', height: '100%' }}>
                  <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.8, color: t.muted }}>&ldquo;{q.quote}&rdquo;</p>
                  <div style={{ marginTop: 9, fontFamily: mono, fontSize: 9.5, color: t.dim, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                    {q.author}
                  </div>
                </Plate>
              </Reveal>
            ))}
          </div>
        </Sheet>
      )}

      {/* ── contact ── */}
      <section
        ref={(el) => register('contact', el)}
        data-pgid="contact"
        style={{ padding: compact ? `38px ${gutter}px 48px` : `70px ${gutter}px`, borderTop: `1px solid ${t.line}` }}
      >
        <div style={{ maxWidth: 1060, margin: '0 auto' }}>
          <Reveal>
            <Plate t={t} style={{ padding: compact ? '18px 16px' : '28px 30px', background: t.bg }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontFamily: mono, fontSize: 9.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: t.dim, marginBottom: 14 }}>
                <span>Drawing 08</span>
                <span style={{ color: t.accent }}>Contact</span>
              </div>
              <h2 style={{ margin: 0, fontSize: compact ? 24 : 32, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.15 }}>
                Got something to build? Let&rsquo;s draft it.
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18, alignItems: 'center' }}>
                <button onClick={contact} className="pgp-btn pgp-btn-primary" style={{ borderRadius: 4, fontFamily: mono, fontSize: 11.5 }}>
                  <Mail size={13} /> send a message
                </button>
                {d.email && (
                  <span style={{ fontFamily: mono, fontSize: 11, color: t.muted, overflowWrap: 'anywhere' }}>{d.email}</span>
                )}
              </div>
              <div style={{ marginTop: 18, fontFamily: mono, fontSize: 9.5, color: t.dim, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                {[d.location, d.website ? prettyUrl(d.website) : ''].filter(Boolean).join('  ·  ')}
              </div>
            </Plate>
          </Reveal>
        </div>
      </section>
    </div>
  )
}
