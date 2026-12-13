import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Github, Globe, Linkedin, Mail, MapPin, Phone, Terminal } from 'lucide-react'
import {
  NavBar, Reveal, buildSections, githubHandle, linkedinHandle, normalize, palette,
  prettyUrl, useElemWidth, useReducedMotion, useSectionNav,
} from './shared'

/* ── typing effect ─────────────────────────────────── */

function TypeLine({ text, speed = 38, delay = 0, className, style }) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(reduce ? text.length : 0)
  const started = useRef(false)

  useEffect(() => {
    if (reduce) {
      setN(text.length)
      return
    }
    started.current = false
    setN(0)
    let i = 0
    let timer = 0
    const wait = window.setTimeout(() => {
      timer = window.setInterval(() => {
        i += 1
        setN(i)
        if (i >= text.length) window.clearInterval(timer)
      }, speed)
      started.current = true
    }, delay)
    return () => {
      window.clearTimeout(wait)
      window.clearInterval(timer)
    }
  }, [text, speed, delay, reduce])

  const done = n >= text.length
  return (
    <span className={`${className || ''} ${done ? '' : 'pgv-caret'}`.trim()} style={style}>
      {text.slice(0, n)}
    </span>
  )
}

/* ── chrome ─────────────────────────────────────────── */

function Section({ id, register, t, children }) {
  return (
    <section
      ref={(el) => register(id, el)}
      data-pgid={id}
      style={{ padding: t.pad, scrollMarginTop: t.scrollPad }}
    >
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>{children}</div>
    </section>
  )
}

function Cmd({ t, children, hint }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 8,
        flexWrap: 'wrap',
        marginBottom: t.compact ? 18 : 26,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 12,
      }}
    >
      <span style={{ color: t.accent }}>$</span>
      <span style={{ color: t.ink, fontWeight: 500 }}>{children}</span>
      {hint ? <span style={{ color: t.dim, fontSize: 11 }}>{hint}</span> : null}
      <span style={{ flex: 1, minWidth: 20, height: 1, background: t.faint }} />
    </div>
  )
}

function Card({ t, children, style }) {
  return (
    <div
      className="pgv-lift"
      style={{
        position: 'relative',
        border: `1px solid rgba(${t.inkRgb},0.14)`,
        borderRadius: 10,
        background: `rgba(${t.inkRgb},0.035)`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.03)',
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export default function DevTerminal({
  data, colors, logo, fluid = false, onContact, stickyTop = '0px',
}) {
  const d = useMemo(() => normalize(data), [data])
  const t0 = useMemo(() => palette(colors), [colors])
  const [rootRef, width] = useElemWidth()

  const compact = fluid && width > 0 && width < 760
  const mid = fluid && width >= 760 && width < 1080
  const navH = compact ? 54 : 60
  const gutter = compact ? 16 : mid ? 28 : 48
  const sections = useMemo(() => buildSections(d), [d])
  const { active, menuOpen, setMenuOpen, register, goTo } = useSectionNav({ sections, navH, fluid })

  const mono = "'JetBrains Mono', monospace"

  const t = {
    ...t0,
    compact,
    mid,
    gutter,
    mono,
    pad: compact ? `40px ${gutter}px` : mid ? `62px ${gutter}px` : `80px ${gutter}px`,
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
        fontFamily: mono,
        backgroundImage: `radial-gradient(rgba(${t.inkRgb},0.055) 1px, transparent 1px)`,
        backgroundSize: '22px 22px',
      }}
    >
      <NavBar
        variant="console"
        t={t}
        name={`~/${(d.name || 'portfolio').toLowerCase().replace(/\s+/g, '-')}`}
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
        ctaLabel="contact"
        ctaIcon={Mail}
      />

      {/* ── hero ── */}
      <section
        ref={(el) => register('hero', el)}
        style={{ padding: compact ? '28px 16px 8px' : `56px ${gutter}px 12px` }}
      >
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <Card t={t} style={{ padding: compact ? '16px 14px' : '20px 22px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: compact ? 16 : 20 }}>
              <span style={{ width: 9, height: 9, borderRadius: 999, background: '#ff5f57' }} />
              <span style={{ width: 9, height: 9, borderRadius: 999, background: '#febc2e' }} />
              <span style={{ width: 9, height: 9, borderRadius: 999, background: '#28c840' }} />
              <span style={{ marginLeft: 8, fontSize: 10.5, color: t.dim, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {d.name} — zsh
              </span>
            </div>

            <div style={{ fontSize: 12, color: t.accent }}>
              <TypeLine text="$ whoami" speed={45} />
            </div>

            <h1
              style={{
                margin: '10px 0 0',
                fontFamily: mono,
                fontSize: compact ? 26 : mid ? 42 : 54,
                lineHeight: 1.08,
                letterSpacing: '-0.03em',
                fontWeight: 700,
                overflowWrap: 'break-word',
              }}
            >
              <TypeLine text={d.name} speed={55} delay={320} />
            </h1>

            <div style={{ marginTop: 8, fontSize: compact ? 12.5 : 14, color: t.muted }}>
              <TypeLine
                text={[d.title, d.specialty, d.level].filter(Boolean).join(' · ') || 'role · specialty'}
                speed={22}
                delay={620}
              />
            </div>

            {d.bio && (
              <p style={{ margin: '16px 0 0', maxWidth: 680, fontSize: compact ? 12.5 : 13, lineHeight: 1.85, color: t.muted }}>
                {d.bio}
              </p>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
              <button onClick={contact} className="pgp-btn pgp-btn-primary" style={{ fontFamily: mono, fontSize: 12, borderRadius: 8 }}>
                <Terminal size={13} /> ./say-hello.sh
              </button>
              {d.github && (
                <a href={d.github} target="_blank" rel="noreferrer" className="pgp-btn pgp-btn-ghost" style={{ fontFamily: mono, fontSize: 12, borderRadius: 8 }}>
                  <Github size={13} /> {githubHandle(d.github)}
                </a>
              )}
            </div>

            {(d.location || d.email || d.phone || d.linkedin || d.website) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 18, fontSize: 11, color: t.dim }}>
                {d.location && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={11} />{d.location}</span>}
                {d.email && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, overflowWrap: 'anywhere' }}><Mail size={11} />{d.email}</span>}
                {d.phone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Phone size={11} />{d.phone}</span>}
                {d.linkedin && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Linkedin size={11} />{linkedinHandle(d.linkedin)}</span>}
                {d.website && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Globe size={11} />{prettyUrl(d.website)}</span>}
              </div>
            )}
          </Card>
        </div>
      </section>

      {/* ── about ── */}
      {d.bio && (
        <Section id="about" register={register} t={t}>
          <Cmd t={t} children="cat about.md" />
          <Reveal>
            <p style={{ margin: 0, fontSize: compact ? 13.5 : 15, lineHeight: 1.9, color: t.muted, maxWidth: 720 }}>
              {d.bio}
            </p>
          </Reveal>
        </Section>
      )}

      {/* ── skills ── */}
      {d.skills.length > 0 && (
        <Section id="skills" register={register} t={t}>
          <Cmd t={t} children="ls skills/" hint={`(${d.skills.length})`} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {d.skills.map((s, i) => (
              <Reveal key={s} delay={i * 35} y={10}>
                <span
                  className="pgv-lift"
                  style={{
                    display: 'inline-block',
                    border: `1px solid rgba(${t.accentRgb},0.28)`,
                    background: `rgba(${t.accentRgb},0.08)`,
                    color: t.accent,
                    borderRadius: 6,
                    padding: compact ? '5px 9px' : '6px 11px',
                    fontSize: compact ? 11 : 11.5,
                    fontFamily: mono,
                  }}
                >
                  {s.toLowerCase().replace(/\s+/g, '-')}
                </span>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── projects ── */}
      {d.projects.length > 0 && (
        <Section id="projects" register={register} t={t}>
          <Cmd t={t} children="ls projects/ --long" hint={`(${d.projects.length})`} />
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
            {d.projects.map((p, i) => (
              <Reveal key={p.id || p.name || i} delay={i * 70}>
                <Card t={t} style={{ padding: compact ? '14px' : '16px', height: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 10.5, color: t.dim, marginBottom: 8 }}>
                    <span style={{ color: t.accent }}>●</span>
                    {String(i + 1).padStart(2, '0')} · project
                  </div>
                  <h3 style={{ margin: 0, fontSize: compact ? 14.5 : 15.5, fontWeight: 700, fontFamily: mono, overflowWrap: 'break-word' }}>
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
                        <span key={tech} style={{ fontSize: 10, color: t.dim, border: `1px solid ${t.faint}`, borderRadius: 4, padding: '2px 6px' }}>
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                  {(p.url || p.repo) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
                      {p.url && (
                        <a href={p.url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: t.accent, fontFamily: mono }}>
                          Visit project <ArrowUpRight size={11} />
                        </a>
                      )}
                      {p.repo && (
                        <a href={p.repo} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: t.muted, fontFamily: mono }}>
                          <Github size={11} /> repo
                        </a>
                      )}
                    </div>
                  )}
                </Card>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── experience ── */}
      {d.experience.length > 0 && (
        <Section id="experience" register={register} t={t}>
          <Cmd t={t} children="cat experience.log" />
          <div style={{ display: 'grid', gap: 10 }}>
            {d.experience.map((e, i) => (
              <Reveal key={e.id || i} delay={i * 55}>
                <Card t={t} style={{ padding: compact ? '13px 14px' : '15px 18px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontSize: 10.5, color: t.accent }}>{e.period || '—'}</span>
                    <span style={{ fontSize: compact ? 13 : 14, fontWeight: 700 }}>
                      {e.role}{e.company ? <span style={{ color: t.muted, fontWeight: 400 }}> @ {e.company}</span> : null}
                    </span>
                  </div>
                  {e.description && (
                    <p style={{ margin: '6px 0 0', fontSize: 12, lineHeight: 1.8, color: t.muted }}>{e.description}</p>
                  )}
                </Card>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── education ── */}
      {d.education.length > 0 && (
        <Section id="education" register={register} t={t}>
          <Cmd t={t} children="cat education.md" />
          <div style={{ display: 'grid', gap: 8 }}>
            {d.education.map((e, i) => (
              <Reveal key={i} delay={i * 45}>
                <div style={{ borderLeft: `2px solid rgba(${t.accentRgb},0.5)`, padding: '2px 0 2px 12px' }}>
                  <div style={{ fontSize: compact ? 13 : 14, fontWeight: 600 }}>{e.school}</div>
                  <div style={{ fontSize: 11.5, color: t.dim, marginTop: 2 }}>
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
          <Cmd t={t} children="grep -r 'kind words'" />
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
            {d.testimonials.map((q, i) => (
              <Reveal key={i} delay={i * 60}>
                <Card t={t} style={{ padding: '15px 16px', height: '100%' }}>
                  <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.8, color: t.muted }}>&ldquo;{q.quote}&rdquo;</p>
                  <div style={{ marginTop: 9, fontSize: 10.5, color: t.dim }}>— {q.author}</div>
                </Card>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── contact ── */}
      <section
        ref={(el) => register('contact', el)}
        data-pgid="contact"
        style={{ padding: compact ? `36px ${gutter}px 48px` : `64px ${gutter}px` }}
      >
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <Reveal>
            <Card t={t} style={{ padding: compact ? '18px 16px' : '22px 24px', borderColor: `rgba(${t.accentRgb},0.3)` }}>
              <div style={{ fontSize: 12, color: t.accent, marginBottom: 10 }}>./contact --now</div>
              <h2 style={{ margin: 0, fontFamily: mono, fontSize: compact ? 20 : 26, letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                Let&rsquo;s talk about your next build.
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
                <button onClick={contact} className="pgp-btn pgp-btn-primary" style={{ fontFamily: mono, fontSize: 12, borderRadius: 8 }}>
                  <Mail size={13} /> send a message
                </button>
                {d.email && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: 11.5, color: t.muted, overflowWrap: 'anywhere' }}>
                    {d.email}
                  </span>
                )}
              </div>
            </Card>
          </Reveal>
        </div>
      </section>

      <div style={{ padding: `14px ${gutter}px 20px`, fontSize: 10.5, color: t.dim, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <span>exit 0</span>
        <span>Built with PortfolioGenie</span>
      </div>
    </div>
  )
}
