import { useMemo } from 'react'
import { ArrowUpRight, Github, Globe, Linkedin, Mail, MapPin, Phone, Sparkles } from 'lucide-react'
import {
  NavBar, Reveal, buildSections, githubHandle, linkedinHandle, normalize, palette,
  prettyUrl, useElemWidth, useSectionNav,
} from './shared'

/* ── shared chrome ──────────────────────────────────── */

function Section({ id, register, t, children }) {
  return (
    <section
      ref={(el) => register(id, el)}
      data-pgid={id}
      style={{ padding: t.pad, scrollMarginTop: t.scrollPad, position: 'relative' }}
    >
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>{children}</div>
    </section>
  )
}

function Head({ t, label, index }) {
  return (
    <Reveal>
      <div style={{ marginBottom: t.compact ? 22 : 30 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            borderRadius: 999,
            border: `1px solid ${t.line}`,
            background: `rgba(${t.inkRgb},0.05)`,
            padding: '4px 11px',
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: t.muted,
          }}
        >
          <span style={{ color: t.accent }}>{index}</span> {label}
        </div>
        <h2
          style={{
            margin: '12px 0 0',
            fontSize: t.compact ? 25 : t.mid ? 32 : 38,
            fontWeight: 600,
            letterSpacing: '-0.025em',
            lineHeight: 1.12,
          }}
        >
          {label}
        </h2>
      </div>
    </Reveal>
  )
}

/** The frosted panel the whole design is built from. */
function Panel({ children, t, style, hover = false }) {
  return (
    <div
      className={hover ? 'pgv-lift' : undefined}
      style={{
        position: 'relative',
        borderRadius: t.compact ? 18 : 22,
        border: `1px solid rgba(${t.inkRgb},0.13)`,
        background: `linear-gradient(155deg, rgba(${t.inkRgb},0.10), rgba(${t.inkRgb},0.035))`,
        backdropFilter: 'blur(14px) saturate(1.2)',
        WebkitBackdropFilter: 'blur(14px) saturate(1.2)',
        boxShadow: `0 22px 60px -40px rgba(0,0,0,0.9), inset 0 1px 0 rgba(${t.inkRgb},0.07)`,
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export default function Glass({
  data, colors, logo, fluid = false, onContact, stickyTop = '0px',
}) {
  const d = useMemo(() => normalize(data), [data])
  const t0 = useMemo(() => palette(colors), [colors])
  const [rootRef, width] = useElemWidth()

  const compact = fluid && width > 0 && width < 760
  const mid = fluid && width >= 760 && width < 1080
  const navH = compact ? 58 : 66
  const gutter = compact ? 16 : mid ? 30 : 48
  const sections = useMemo(() => buildSections(d), [d])
  const { active, menuOpen, setMenuOpen, register, goTo } = useSectionNav({ sections, navH, fluid })

  const t = {
    ...t0,
    compact,
    mid,
    gutter,
    pad: compact ? `46px ${gutter}px` : mid ? `68px ${gutter}px` : `88px ${gutter}px`,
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
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* drifting light, behind everything */}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        <div
          className="pgv-blob"
          style={{
            position: 'absolute',
            top: '-12%',
            left: '-18%',
            width: '62%',
            height: '46%',
            borderRadius: '50%',
            background: `radial-gradient(circle at 40% 40%, rgba(${t.accentRgb},0.45), transparent 68%)`,
            filter: 'blur(28px)',
          }}
        />
        <div
          className="pgv-blob"
          style={{
            position: 'absolute',
            top: '28%',
            right: '-20%',
            width: '58%',
            height: '44%',
            borderRadius: '50%',
            background: `radial-gradient(circle at 60% 50%, rgba(${t.accentRgb},0.28), transparent 70%)`,
            filter: 'blur(34px)',
            animationDelay: '-7s',
          }}
        />
        <div
          className="pgv-blob"
          style={{
            position: 'absolute',
            bottom: '-14%',
            left: '18%',
            width: '56%',
            height: '40%',
            borderRadius: '50%',
            background: `radial-gradient(circle at 50% 50%, rgba(${t.accentRgb},0.22), transparent 72%)`,
            filter: 'blur(38px)',
            animationDelay: '-12s',
          }}
        />
      </div>

      <div style={{ position: 'relative' }}>
        <NavBar
          variant="glass"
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
          ctaLabel="Say hello"
          ctaIcon={Sparkles}
        />

        {/* ── hero ── */}
        <section
          ref={(el) => register('hero', el)}
          style={{ padding: compact ? '26px 16px 0' : `54px ${gutter}px 0` }}
        >
          <div style={{ maxWidth: 1100, margin: '0 auto' }}>
            <Panel t={t} style={{ padding: compact ? '24px 20px' : mid ? '38px 40px' : '52px 56px' }}>
              <Reveal>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    borderRadius: 999,
                    padding: '5px 12px',
                    background: `rgba(${t.accentRgb},0.14)`,
                    border: `1px solid rgba(${t.accentRgb},0.34)`,
                    color: t.accent,
                    fontSize: 10.5,
                    fontWeight: 600,
                    letterSpacing: '0.16em',
                    textTransform: 'uppercase',
                  }}
                >
                  {[d.specialty, d.level].filter(Boolean).join(' · ') || 'Portfolio'}
                </div>
              </Reveal>

              <Reveal delay={80}>
                <h1
                  style={{
                    margin: compact ? '16px 0 0' : '22px 0 0',
                    fontSize: compact ? 34 : mid ? 52 : 68,
                    lineHeight: 1.02,
                    letterSpacing: '-0.035em',
                    fontWeight: 600,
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
                      marginTop: 10,
                      fontSize: compact ? 15 : 18,
                      fontWeight: 500,
                      background: `linear-gradient(90deg, ${t.accent}, rgba(${t.inkRgb},0.92))`,
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      backgroundClip: 'text',
                    }}
                  >
                    {d.title}
                  </div>
                </Reveal>
              )}

              {d.bio && (
                <Reveal delay={200}>
                  <p
                    style={{
                      margin: '18px 0 0',
                      maxWidth: 620,
                      fontSize: compact ? 14 : 15,
                      lineHeight: 1.75,
                      color: t.muted,
                    }}
                  >
                    {d.bio}
                  </p>
                </Reveal>
              )}

              <Reveal delay={260}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 24 }}>
                  <button onClick={contact} className="pgp-btn pgp-btn-primary">
                    <Mail size={14} /> Work with me
                  </button>
                  {d.github && (
                    <a href={d.github} target="_blank" rel="noreferrer" className="pgp-btn pgp-btn-ghost">
                      <Github size={14} /> GitHub
                    </a>
                  )}
                  {d.website && (
                    <a href={d.website} target="_blank" rel="noreferrer" className="pgp-btn pgp-btn-ghost">
                      <Globe size={14} /> Website
                    </a>
                  )}
                </div>
              </Reveal>

              {(d.location || d.email || d.phone) && (
                <Reveal delay={320}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 20, fontSize: 12, color: t.dim }}>
                    {d.location && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <MapPin size={12} /> {d.location}
                      </span>
                    )}
                    {d.email && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, overflowWrap: 'anywhere' }}>
                        <Mail size={12} /> {d.email}
                      </span>
                    )}
                    {d.phone && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Phone size={12} /> {d.phone}
                      </span>
                    )}
                  </div>
                </Reveal>
              )}
            </Panel>
          </div>
        </section>

        {/* ── skills ── */}
        {d.skills.length > 0 && (
          <Section id="skills" register={register} t={t}>
            <Head t={t} label="Skills" index="01" />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9 }}>
              {d.skills.map((s, i) => (
                <Reveal key={s} delay={i * 45} y={12}>
                  <span
                    className="pgv-lift"
                    style={{
                      display: 'inline-block',
                      borderRadius: 999,
                      border: `1px solid rgba(${t.inkRgb},0.14)`,
                      background: `linear-gradient(150deg, rgba(${t.inkRgb},0.11), rgba(${t.inkRgb},0.04))`,
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                      padding: compact ? '7px 13px' : '8px 16px',
                      fontSize: compact ? 12.5 : 13.5,
                      fontWeight: 500,
                    }}
                  >
                    {s}
                  </span>
                </Reveal>
              ))}
            </div>
          </Section>
        )}

        {/* ── projects ── */}
        {d.projects.length > 0 && (
          <Section id="projects" register={register} t={t}>
            <Head t={t} label="Projects" index="02" />
            <div
              style={{
                display: 'grid',
                gap: compact ? 12 : 16,
                gridTemplateColumns: compact ? '1fr' : '1fr 1fr',
              }}
            >
              {d.projects.map((p, i) => (
                <Reveal key={p.id || p.name || i} delay={i * 70}>
                  <Panel t={t} hover style={{ padding: compact ? '18px' : '22px', height: '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
                      <h3
                        style={{
                          margin: 0,
                          fontSize: compact ? 17 : 19,
                          fontWeight: 600,
                          letterSpacing: '-0.015em',
                          overflowWrap: 'break-word',
                        }}
                      >
                        {p.name}
                      </h3>
                      <span style={{ fontSize: 10.5, color: t.dim, flexShrink: 0 }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                    </div>
                    {p.description && (
                      <p style={{ margin: '9px 0 0', fontSize: 13.5, lineHeight: 1.7, color: t.muted }}>
                        {p.description}
                      </p>
                    )}
                    {!!(p.tech || []).length && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
                        {p.tech.map((tech) => (
                          <span
                            key={tech}
                            style={{
                              borderRadius: 6,
                              padding: '3px 8px',
                              fontSize: 10.5,
                              background: `rgba(${t.accentRgb},0.12)`,
                              color: t.accent,
                              border: `1px solid rgba(${t.accentRgb},0.24)`,
                            }}
                          >
                            {tech}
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
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 600, color: t.accent }}
                          >
                            Visit project <ArrowUpRight size={12} />
                          </a>
                        )}
                        {p.repo && (
                          <a
                            href={p.repo}
                            target="_blank"
                            rel="noreferrer"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 600, color: t.muted }}
                          >
                            <Github size={12} /> Source
                          </a>
                        )}
                      </div>
                    )}
                  </Panel>
                </Reveal>
              ))}
            </div>
          </Section>
        )}

        {/* ── experience ── */}
        {d.experience.length > 0 && (
          <Section id="experience" register={register} t={t}>
            <Head t={t} label="Experience" index="03" />
            <Panel t={t} style={{ padding: compact ? '6px 16px' : '8px 24px' }}>
              {d.experience.map((e, i) => (
                <div
                  key={e.id || i}
                  style={{
                    display: 'flex',
                    flexDirection: compact ? 'column' : 'row',
                    gap: compact ? 3 : 20,
                    padding: compact ? '15px 0' : '18px 0',
                    borderTop: i ? `1px solid rgba(${t.inkRgb},0.09)` : 'none',
                  }}
                >
                  <div style={{ flexShrink: 0, width: compact ? 'auto' : 140, fontSize: 11.5, color: t.accent, fontWeight: 600, paddingTop: compact ? 0 : 2 }}>
                    {e.period || '—'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: compact ? 15 : 16, fontWeight: 600 }}>
                      {e.role}{e.company ? <span style={{ color: t.muted, fontWeight: 400 }}> — {e.company}</span> : null}
                    </div>
                    {e.description && (
                      <p style={{ margin: '5px 0 0', fontSize: 13, lineHeight: 1.7, color: t.muted }}>
                        {e.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </Panel>
          </Section>
        )}

        {/* ── education ── */}
        {d.education.length > 0 && (
          <Section id="education" register={register} t={t}>
            <Head t={t} label="Education" index="04" />
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
              {d.education.map((e, i) => (
                <Reveal key={i} delay={i * 55}>
                  <Panel t={t} style={{ padding: '16px 18px', height: '100%' }}>
                    <div style={{ fontSize: 15, fontWeight: 600, overflowWrap: 'break-word' }}>{e.school}</div>
                    <div style={{ marginTop: 4, fontSize: 12.5, color: t.muted }}>
                      {[e.degree, e.period].filter(Boolean).join(' · ')}
                    </div>
                  </Panel>
                </Reveal>
              ))}
            </div>
          </Section>
        )}

        {/* ── kind words ── */}
        {d.testimonials.length > 0 && (
          <Section id="words" register={register} t={t}>
            <Head t={t} label="Kind words" index="05" />
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
              {d.testimonials.map((q, i) => (
                <Reveal key={i} delay={i * 60}>
                  <Panel t={t} style={{ padding: '18px 20px', height: '100%' }}>
                    <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.75 }}>&ldquo;{q.quote}&rdquo;</p>
                    <div style={{ marginTop: 10, fontSize: 11.5, color: t.dim }}>{q.author}</div>
                  </Panel>
                </Reveal>
              ))}
            </div>
          </Section>
        )}

        {/* ── contact ── */}
        <section
          ref={(el) => register('contact', el)}
          data-pgid="contact"
          style={{ padding: compact ? `40px ${gutter}px 52px` : `70px ${gutter}px` }}
        >
          <div style={{ maxWidth: 1100, margin: '0 auto' }}>
            <Reveal>
              <Panel t={t} style={{ padding: compact ? '26px 20px' : '42px 46px', textAlign: 'center' }}>
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(60% 90% at 50% 0%, rgba(${t.accentRgb},0.20), transparent 70%)`, pointerEvents: 'none' }} />
                <div style={{ position: 'relative' }}>
                  <h2 style={{ margin: 0, fontSize: compact ? 26 : 34, fontWeight: 600, letterSpacing: '-0.03em' }}>
                    Let&rsquo;s build something
                  </h2>
                  <p style={{ margin: '10px auto 0', maxWidth: 460, fontSize: 13.5, lineHeight: 1.7, color: t.muted }}>
                    Available for work, collaboration, or a conversation about an idea.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 22 }}>
                    <button onClick={contact} className="pgp-btn pgp-btn-primary">
                      <Mail size={14} /> Send a message
                    </button>
                    {d.linkedin && (
                      <a href={d.linkedin} target="_blank" rel="noreferrer" className="pgp-btn pgp-btn-ghost">
                        <Linkedin size={14} /> {linkedinHandle(d.linkedin)}
                      </a>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'center', marginTop: 20, fontSize: 11.5, color: t.dim }}>
                    {d.github && <span style={{ overflowWrap: 'anywhere' }}>{githubHandle(d.github)}</span>}
                    {d.website && <span style={{ overflowWrap: 'anywhere' }}>{prettyUrl(d.website)}</span>}
                    {d.location && <span>{d.location}</span>}
                  </div>
                </div>
              </Panel>
            </Reveal>
          </div>
        </section>
      </div>
    </div>
  )
}
