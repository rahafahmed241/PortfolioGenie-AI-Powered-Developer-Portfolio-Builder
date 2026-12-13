import { useMemo } from 'react'
import { ArrowUpRight, Github, Globe, Linkedin, Mail, MapPin, Phone } from 'lucide-react'
import { readableOn } from '../ui'
import {
  NavBar, Reveal, buildSections, githubHandle, linkedinHandle, normalize, palette,
  prettyUrl, useElemWidth, useSectionNav,
} from './shared'

function Section({ id, register, t, children, tint }) {
  return (
    <section
      ref={(el) => register(id, el)}
      data-pgid={id}
      style={{
        padding: t.pad,
        scrollMarginTop: t.scrollPad,
        background: tint ? `rgba(${t.inkRgb},0.025)` : 'transparent',
        borderTop: `1px solid ${t.line}`,
      }}
    >
      <div style={{ maxWidth: 1040, margin: '0 auto' }}>{children}</div>
    </section>
  )
}

function Label({ t, index, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: t.compact ? 22 : 32 }}>
      <span
        style={{
          fontSize: 10,
          fontWeight: 600,
          letterSpacing: '0.32em',
          textTransform: 'uppercase',
          color: t.accent,
        }}
      >
        {children}
      </span>
      <span style={{ flex: 1, height: 1, background: t.line }} />
      <span style={{ fontSize: 10.5, color: t.dim, letterSpacing: '0.2em' }}>{index}</span>
    </div>
  )
}

export default function ElegantStudio({
  data, colors, logo, fluid = false, onContact, stickyTop = '0px',
}) {
  const d = useMemo(() => normalize(data), [data])
  const t0 = useMemo(() => palette(colors), [colors])
  const [rootRef, width] = useElemWidth()

  const compact = fluid && width > 0 && width < 760
  const mid = fluid && width >= 760 && width < 1080
  const navH = compact ? 56 : 68
  const gutter = compact ? 20 : mid ? 36 : 60
  const sections = useMemo(() => buildSections(d), [d])
  const { active, menuOpen, setMenuOpen, register, goTo } = useSectionNav({ sections, navH, fluid })

  const serif = "'Instrument Serif', Georgia, serif"
  const t = {
    ...t0,
    compact,
    mid,
    gutter,
    serif,
    pad: compact ? `48px ${gutter}px` : mid ? `72px ${gutter}px` : `92px ${gutter}px`,
    scrollPad: `calc(${stickyTop} + ${navH}px)`,
  }

  function contact() {
    if (onContact) {
      onContact()
      return
    }
    goTo('contact')
  }

  const meta = [d.title, d.specialty, d.location].filter(Boolean)

  return (
    <div
      ref={rootRef}
      className="pgp-root"
      style={{ ...t0.vars, background: t.bg, color: t.ink, minHeight: '100%' }}
    >
      <NavBar
        variant="magazine"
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
        ctaLabel="Enquire"
        ctaIcon={Mail}
      />

      {/* ── hero ── */}
      <section
        ref={(el) => register('hero', el)}
        style={{
          padding: compact ? `34px ${gutter}px 32px` : mid ? `58px ${gutter}px 54px` : `76px ${gutter}px 66px`,
          borderBottom: `1px solid ${t.line}`,
        }}
      >
        <div style={{ maxWidth: 1040, margin: '0 auto' }}>
          <Reveal>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 10,
                fontSize: 9.5,
                fontWeight: 600,
                letterSpacing: '0.3em',
                textTransform: 'uppercase',
                color: t.dim,
                marginBottom: compact ? 18 : 26,
              }}
            >
              <span>Portfolio</span>
              <span style={{ width: 18, height: 1, background: t.accent }} />
              <span>Selected work</span>
            </div>
          </Reveal>

          <Reveal delay={70}>
            <h1
              style={{
                margin: 0,
                fontFamily: serif,
                fontSize: compact ? 44 : mid ? 76 : 104,
                lineHeight: 0.98,
                letterSpacing: '-0.025em',
                fontWeight: 400,
                overflowWrap: 'break-word',
              }}
            >
              {d.name}
            </h1>
          </Reveal>

          {d.title && (
            <Reveal delay={140}>
              <div
                style={{
                  marginTop: compact ? 12 : 16,
                  fontFamily: serif,
                  fontStyle: 'italic',
                  fontSize: compact ? 19 : mid ? 24 : 28,
                  color: t.accent,
                  overflowWrap: 'break-word',
                }}
              >
                {d.title}
              </div>
            </Reveal>
          )}

          <Reveal delay={200}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: compact ? 6 : 10,
                marginTop: 14,
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: t.dim,
              }}
            >
              {meta.map((m, i) => (
                <span key={m} style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  {i ? <span style={{ color: t.accent }}>·</span> : null}
                  {m}
                </span>
              ))}
            </div>
          </Reveal>

          <div
            style={{
              display: 'grid',
              gap: compact ? 18 : 40,
              gridTemplateColumns: compact ? '1fr' : '1.4fr 1fr',
              marginTop: compact ? 24 : 40,
              alignItems: 'start',
            }}
          >
            <Reveal delay={250}>
              <p
                style={{
                  margin: 0,
                  fontFamily: serif,
                  fontSize: compact ? 18 : mid ? 21 : 23,
                  lineHeight: 1.55,
                  color: t.ink,
                }}
              >
                {d.bio || 'Your bio will appear here once you write it.'}
              </p>
            </Reveal>
            <Reveal delay={320}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  onClick={contact}
                  className="pgp-btn pgp-btn-primary"
                  style={{ fontFamily: "'Inter', sans-serif", letterSpacing: '0.12em', textTransform: 'uppercase', fontSize: 11 }}
                >
                  Start a conversation <ArrowUpRight size={14} />
                </button>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 4 }}>
                  {d.github && (
                    <a href={d.github} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: t.muted }}>
                      <Github size={12} /> {githubHandle(d.github)}
                    </a>
                  )}
                  {d.linkedin && (
                    <a href={d.linkedin} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: t.muted }}>
                      <Linkedin size={12} /> {linkedinHandle(d.linkedin)}
                    </a>
                  )}
                  {d.website && (
                    <a href={d.website} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: t.muted }}>
                      <Globe size={12} /> {prettyUrl(d.website)}
                    </a>
                  )}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── about ── */}
      {d.bio && (
        <Section id="about" register={register} t={t} tint>
          <Label t={t} index="01">About</Label>
          <Reveal>
            <p
              style={{
                margin: 0,
                maxWidth: 720,
                fontFamily: serif,
                fontSize: compact ? 18 : 22,
                lineHeight: 1.6,
                color: t.ink,
              }}
            >
              {d.bio}
            </p>
          </Reveal>
          {(d.location || d.email || d.phone) && (
            <Reveal delay={80}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginTop: 22, fontSize: 11.5, color: t.dim, letterSpacing: '0.06em' }}>
                {d.location && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MapPin size={12} />{d.location}</span>}
                {d.email && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, overflowWrap: 'anywhere' }}><Mail size={12} />{d.email}</span>}
                {d.phone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Phone size={12} />{d.phone}</span>}
              </div>
            </Reveal>
          )}
        </Section>
      )}

      {/* ── skills ── */}
      {d.skills.length > 0 && (
        <Section id="skills" register={register} t={t}>
          <Label t={t} index="02">Practice</Label>
          <div
            style={{
              display: 'grid',
              gap: compact ? '0' : '0 56px',
              gridTemplateColumns: compact ? '1fr' : '1fr 1fr',
            }}
          >
            {d.skills.map((s, i) => (
              <Reveal key={s} delay={i * 40} y={10}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 8,
                    padding: '12px 0',
                    borderBottom: `1px solid ${t.line}`,
                    fontSize: compact ? 13.5 : 14,
                  }}
                >
                  <span style={{ flexShrink: 0 }}>{s}</span>
                  <span style={{ flex: 1, borderBottom: `1px dotted ${t.line}`, transform: 'translateY(-3px)' }} />
                  <span style={{ fontSize: 10, color: t.dim, letterSpacing: '0.16em' }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── projects ── */}
      {d.projects.length > 0 && (
        <Section id="projects" register={register} t={t} tint>
          <Label t={t} index="03">Selected projects</Label>
          <div>
            {d.projects.map((p, i) => (
              <Reveal key={p.id || p.name || i} delay={i * 70}>
                <article
                  className="pgv-lift"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: compact ? '1fr' : '56px 1fr 210px',
                    gap: compact ? 8 : 22,
                    padding: compact ? '20px 0' : '28px 0',
                    borderBottom: `1px solid ${t.line}`,
                    alignItems: 'start',
                  }}
                >
                  <div style={{ fontFamily: serif, fontSize: compact ? 18 : 22, color: t.accent, lineHeight: 1 }}>
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3
                      style={{
                        margin: 0,
                        fontFamily: serif,
                        fontSize: compact ? 24 : mid ? 30 : 34,
                        lineHeight: 1.12,
                        letterSpacing: '-0.015em',
                        overflowWrap: 'break-word',
                      }}
                    >
                      {p.name}
                    </h3>
                    {p.description && (
                      <p style={{ margin: '8px 0 0', maxWidth: 560, fontSize: 13.5, lineHeight: 1.75, color: t.muted }}>
                        {p.description}
                      </p>
                    )}
                    {!!(p.tech || []).length && (
                      <div style={{ marginTop: 10, fontSize: 10.5, letterSpacing: '0.16em', textTransform: 'uppercase', color: t.dim }}>
                        {p.tech.join(' · ')}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: compact ? 'flex-start' : 'flex-end' }}>
                    {p.url && (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="pgv-rule-link"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: t.ink }}
                      >
                        Visit project <ArrowUpRight size={12} />
                      </a>
                    )}
                    {p.repo && (
                      <a
                        href={p.repo}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: t.dim, letterSpacing: '0.1em' }}
                      >
                        <Github size={11} /> Source
                      </a>
                    )}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── experience ── */}
      {d.experience.length > 0 && (
        <Section id="experience" register={register} t={t}>
          <Label t={t} index="04">Experience</Label>
          <div>
            {d.experience.map((e, i) => (
              <Reveal key={e.id || i} delay={i * 55}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: compact ? '1fr' : '170px 1fr',
                    gap: compact ? 4 : 24,
                    padding: compact ? '16px 0' : '20px 0',
                    borderBottom: `1px solid ${t.line}`,
                  }}
                >
                  <div style={{ fontSize: 10.5, letterSpacing: '0.2em', textTransform: 'uppercase', color: t.dim, paddingTop: compact ? 0 : 5 }}>
                    {e.period || '—'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontFamily: serif, fontSize: compact ? 19 : 22, lineHeight: 1.25 }}>
                      {e.role}{e.company ? <span style={{ color: t.muted }}>, {e.company}</span> : null}
                    </div>
                    {e.description && (
                      <p style={{ margin: '6px 0 0', fontSize: 13.5, lineHeight: 1.75, color: t.muted, maxWidth: 620 }}>
                        {e.description}
                      </p>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── education ── */}
      {d.education.length > 0 && (
        <Section id="education" register={register} t={t} tint>
          <Label t={t} index="05">Education</Label>
          <div style={{ display: 'grid', gap: compact ? 12 : '0 48px', gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
            {d.education.map((e, i) => (
              <Reveal key={i} delay={i * 50}>
                <div style={{ paddingBottom: compact ? 0 : 14 }}>
                  <div style={{ fontFamily: serif, fontSize: compact ? 18 : 20 }}>{e.school}</div>
                  <div style={{ marginTop: 3, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: t.dim }}>
                    {[e.degree, e.period].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── kind words ── */}
      {d.testimonials.length > 0 && (
        <Section id="words" register={register} t={t}>
          <Label t={t} index="06">Kind words</Label>
          <div style={{ display: 'grid', gap: compact ? 20 : '0 48px', gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
            {d.testimonials.map((q, i) => (
              <Reveal key={i} delay={i * 60}>
                <div>
                  <p style={{ margin: 0, fontFamily: serif, fontSize: compact ? 19 : 21, lineHeight: 1.5 }}>
                    &ldquo;{q.quote}&rdquo;
                  </p>
                  <div style={{ marginTop: 8, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: t.dim }}>
                    {q.author}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── contact ── */}
      <section
        ref={(el) => register('contact', el)}
        data-pgid="contact"
        style={{
          scrollMarginTop: t.scrollPad,
          padding: compact ? `46px ${gutter}px` : `84px ${gutter}px`,
          borderTop: `1px solid ${t.line}`,
          background: t.primary,
          color: readableOn(t.primary),
        }}
      >
        <div style={{ maxWidth: 1040, margin: '0 auto', textAlign: 'center' }}>
          <Reveal>
            <div style={{ fontSize: 9.5, fontWeight: 600, letterSpacing: '0.34em', textTransform: 'uppercase', opacity: 0.66 }}>
              Contact
            </div>
            <h2
              style={{
                margin: '12px 0 0',
                fontFamily: serif,
                fontSize: compact ? 34 : mid ? 52 : 64,
                lineHeight: 1.05,
                letterSpacing: '-0.02em',
              }}
            >
              Let&rsquo;s make something considered.
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginTop: 26 }}>
              <button
                onClick={contact}
                className="pgp-btn"
                style={{
                  background: t.accent,
                  color: t0.onAccent,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  fontSize: 11,
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                Enquire <ArrowUpRight size={14} />
              </button>
              {d.email && (
                <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: 13, opacity: 0.85, overflowWrap: 'anywhere' }}>
                  {d.email}
                </span>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      <div
        style={{
          padding: `16px ${gutter}px`,
          fontSize: 10,
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
          color: t.dim,
          display: 'flex',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          borderTop: `1px solid ${t.line}`,
        }}
      >
        <span>{d.name}</span>
        <span>Built with PortfolioGenie</span>
      </div>
    </div>
  )
}
