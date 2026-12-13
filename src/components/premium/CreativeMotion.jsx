import { useMemo } from 'react'
import {
  ArrowDownRight, ArrowUpRight, Github, Globe, Linkedin, Mail, MapPin, Phone,
} from 'lucide-react'
import {
  NavBar, Reveal, buildSections, githubHandle, initialsOf, linkedinHandle, normalize,
  palette, prettyUrl, useElemWidth, useSectionNav,
} from './shared'

/* Section chrome lives at module scope so the section never remounts when the
   nav highlight moves. */
function Section({ id, register, t, children, first }) {
  return (
    <section
      ref={(el) => register(id, el)}
      data-pgid={id}
      style={{
        padding: t.pad,
        scrollMarginTop: t.scrollPad,
        borderTop: first ? 'none' : `1px solid ${t.line}`,
      }}
    >
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>{children}</div>
    </section>
  )
}

function SectionLabel({ t, index, children }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 10,
        marginBottom: t.compact ? 22 : 34,
        fontFamily: "'Space Grotesk', 'Inter', sans-serif",
      }}
    >
      <span style={{ fontSize: 11, fontWeight: 700, color: t.accent, letterSpacing: '0.1em' }}>
        {index}
      </span>
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.22em',
          textTransform: 'uppercase',
          color: t.dim,
        }}
      >
        {children}
      </span>
      <span style={{ flex: 1, height: 1, background: t.line }} />
    </div>
  )
}

export default function CreativeMotion({ data, colors, logo, fluid = false, onContact, stickyTop = '0px' }) {
  const d = useMemo(() => normalize(data), [data])
  const t0 = useMemo(() => palette(colors), [colors])
  const [rootRef, width] = useElemWidth()

  const compact = fluid && width > 0 && width < 760
  const mid = fluid && width >= 760 && width < 1080
  const navH = compact ? 58 : 64
  const gutter = compact ? 20 : mid ? 36 : 64
  const sections = useMemo(() => buildSections(d), [d])
  const { active, menuOpen, setMenuOpen, register, goTo } = useSectionNav({ sections, navH, fluid })

  const t = {
    ...t0,
    compact,
    mid,
    gutter,
    pad: compact ? `52px ${gutter}px` : mid ? `76px ${gutter}px` : `92px ${gutter}px`,
    scrollPad: `calc(${stickyTop} + ${navH}px)`,
    serif: "'Instrument Serif', Georgia, serif",
    sans: "'Space Grotesk', 'Inter', sans-serif",
  }

  function contact() {
    if (onContact) {
      onContact()
      return
    }
    goTo('contact')
  }

  const H1 = compact ? 40 : mid ? 66 : 92
  const words = d.name.split(/\s+/).filter(Boolean)
  const marquee = `${d.title || 'Portfolio'} — ${d.specialty || 'Engineering'} — `

  return (
    <div
      ref={rootRef}
      className="pgp-root"
      style={{ ...t0.vars, background: t.bg, color: t.ink, minHeight: '100%' }}
    >
      <NavBar
        variant="bar"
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
        ctaLabel="Get in touch"
        ctaIcon={Mail}
      />

      {/* ── hero ── */}
      <section
        ref={(el) => register('hero', el)}
        style={{ padding: compact ? '30px 20px 0' : `54px ${gutter}px 0`, overflow: 'hidden' }}
      >
        <div style={{ maxWidth: 1120, margin: '0 auto' }}>
          <Reveal>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                marginBottom: compact ? 18 : 26,
                fontFamily: t.sans,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: t.dim,
              }}
            >
              <span style={{ width: 26, height: 2, background: t.accent }} />
              {[d.specialty, d.level, d.location].filter(Boolean).join(' · ') || 'Portfolio'}
            </div>
          </Reveal>

          <h1
            style={{
              margin: 0,
              fontFamily: t.sans,
              fontSize: H1,
              lineHeight: 0.92,
              letterSpacing: '-0.04em',
              textTransform: 'uppercase',
              fontWeight: 700,
            }}
          >
            {words.map((w, i) => (
              <Reveal key={`${w}-${i}`} delay={i * 90} y={26}>
                <span style={{ display: 'block', overflowWrap: 'break-word' }}>{w}</span>
              </Reveal>
            ))}
            {d.title && (
              <Reveal delay={words.length * 90 + 60} y={20}>
                <span
                  style={{
                    display: 'block',
                    fontFamily: t.serif,
                    fontStyle: 'italic',
                    fontWeight: 400,
                    textTransform: 'none',
                    letterSpacing: '-0.01em',
                    fontSize: compact ? 30 : mid ? 46 : 62,
                    color: t.accent,
                    marginTop: 6,
                    overflowWrap: 'break-word',
                  }}
                >
                  {d.title}
                </span>
              </Reveal>
            )}
          </h1>

          <Reveal delay={220}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'flex-end',
                gap: compact ? 18 : 32,
                justifyContent: 'space-between',
                margin: compact ? '22px 0 26px' : '34px 0 34px',
              }}
            >
              <p
                style={{
                  margin: 0,
                  maxWidth: 520,
                  fontSize: compact ? 14.5 : 15.5,
                  lineHeight: 1.7,
                  color: t.muted,
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                {d.bio || 'Your bio will appear here once you write it.'}
              </p>
              <button
                onClick={contact}
                className="pgp-btn pgp-btn-primary"
                style={{ fontFamily: t.sans, textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: 11.5 }}
              >
                Start a conversation <ArrowDownRight size={15} />
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* marquee strip */}
      <div
        aria-hidden="true"
        style={{
          borderTop: `1px solid ${t.line}`,
          borderBottom: `1px solid ${t.line}`,
          background: t.accent,
          color: t.onAccent,
          overflow: 'hidden',
          padding: '9px 0',
        }}
      >
        <div className="pgv-marquee" style={{ fontFamily: t.sans, fontSize: 12, fontWeight: 700, letterSpacing: '0.24em', textTransform: 'uppercase' }}>
          <span style={{ paddingRight: 24 }}>{marquee.repeat(6)}</span>
          <span style={{ paddingRight: 24 }}>{marquee.repeat(6)}</span>
        </div>
      </div>

      {/* ── about ── */}
      {d.bio && (
        <Section id="about" register={register} t={t} first>
          <div
            style={{
              display: 'grid',
              gap: compact ? 16 : 40,
              gridTemplateColumns: compact ? '1fr' : '200px 1fr',
            }}
          >
            <div style={{ fontFamily: t.sans, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: t.dim, paddingTop: compact ? 0 : 8 }}>
              About
            </div>
            <Reveal>
              <p
                style={{
                  margin: 0,
                  fontFamily: t.sans,
                  fontSize: compact ? 20 : mid ? 26 : 30,
                  lineHeight: 1.35,
                  letterSpacing: '-0.015em',
                  fontWeight: 500,
                }}
              >
                {d.bio}
              </p>
              {d.hasLinks && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 22 }}>
                  {d.email && <ContactChip t={t} icon={Mail} label={d.email} />}
                  {d.phone && <ContactChip t={t} icon={Phone} label={d.phone} />}
                  {d.github && <ContactChip t={t} icon={Github} label={githubHandle(d.github)} href={d.github} />}
                  {d.linkedin && <ContactChip t={t} icon={Linkedin} label={linkedinHandle(d.linkedin)} href={d.linkedin} />}
                  {d.website && <ContactChip t={t} icon={Globe} label={prettyUrl(d.website)} href={d.website} />}
                  {d.location && <ContactChip t={t} icon={MapPin} label={d.location} />}
                </div>
              )}
            </Reveal>
          </div>
        </Section>
      )}

      {/* ── skills ── */}
      {d.skills.length > 0 && (
        <Section id="skills" register={register} t={t}>
          <SectionLabel t={t} index="01">Skills</SectionLabel>
          <div
            style={{
              display: 'grid',
              gap: compact ? 0 : '0 40px',
              gridTemplateColumns: compact ? '1fr' : '1fr 1fr',
            }}
          >
            {d.skills.map((s, i) => (
              <Reveal key={s} delay={i * 40} y={12}>
                <div
                  className="pgv-rule-link"
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 12,
                    padding: compact ? '11px 0' : '13px 0',
                    borderBottom: `1px solid ${t.line}`,
                    fontFamily: t.sans,
                    fontSize: compact ? 15 : 16.5,
                    fontWeight: 500,
                  }}
                >
                  <span style={{ fontSize: 10.5, color: t.accent, fontWeight: 700, minWidth: 18 }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span style={{ overflowWrap: 'break-word' }}>{s}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </Section>
      )}

      {/* ── projects ── */}
      {d.projects.length > 0 && (
        <Section id="projects" register={register} t={t}>
          <SectionLabel t={t} index="02">Selected work</SectionLabel>
          <div>
            {d.projects.map((p, i) => (
              <Reveal key={p.id || p.name || i} delay={i * 60}>
                <article
                  className="pgv-lift"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: compact ? '1fr' : '84px 1fr',
                    gap: compact ? 8 : 24,
                    padding: compact ? '20px 0' : '26px 0',
                    borderBottom: `1px solid ${t.line}`,
                  }}
                >
                  <div
                    style={{
                      fontFamily: t.serif,
                      fontSize: compact ? 22 : 30,
                      color: t.accent,
                      lineHeight: 1,
                    }}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3
                      style={{
                        margin: 0,
                        fontFamily: t.sans,
                        fontSize: compact ? 22 : mid ? 30 : 36,
                        letterSpacing: '-0.025em',
                        lineHeight: 1.1,
                        overflowWrap: 'break-word',
                      }}
                    >
                      {p.name}
                    </h3>
                    {p.description && (
                      <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.7, color: t.muted, maxWidth: 620 }}>
                        {p.description}
                      </p>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 14 }}>
                      {(p.tech || []).map((tech) => (
                        <span
                          key={tech}
                          className="pgp-chip"
                          style={{ fontFamily: t.sans, fontSize: 10.5, letterSpacing: '0.06em', textTransform: 'uppercase' }}
                        >
                          {tech}
                        </span>
                      ))}
                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="pgv-rule-link"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 700, color: t.accent, fontFamily: t.sans, textTransform: 'uppercase', letterSpacing: '0.1em' }}
                        >
                          Visit project <ArrowUpRight size={12} />
                        </a>
                      )}
                      {p.repo && (
                        <a
                          href={p.repo}
                          target="_blank"
                          rel="noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 600, color: t.muted, fontFamily: t.sans }}
                        >
                          <Github size={12} /> Source
                        </a>
                      )}
                    </div>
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
          <SectionLabel t={t} index="03">Experience</SectionLabel>
          <div>
            {d.experience.map((e, i) => (
              <Reveal key={e.id || i} delay={i * 55}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: compact ? '1fr' : '160px 1fr',
                    gap: compact ? 6 : 24,
                    padding: compact ? '16px 0' : '20px 0',
                    borderBottom: `1px solid ${t.line}`,
                  }}
                >
                  <div style={{ fontFamily: t.sans, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', color: t.accent, paddingTop: compact ? 0 : 4 }}>
                    {e.period || '—'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontFamily: t.sans, fontSize: compact ? 16 : 18, fontWeight: 600, letterSpacing: '-0.01em' }}>
                      {e.role}{e.company ? <span style={{ color: t.muted, fontWeight: 400 }}> — {e.company}</span> : null}
                    </div>
                    {e.description && (
                      <p style={{ margin: '6px 0 0', fontSize: 13.5, lineHeight: 1.7, color: t.muted, maxWidth: 640 }}>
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
        <Section id="education" register={register} t={t}>
          <SectionLabel t={t} index="04">Education</SectionLabel>
          <div style={{ display: 'grid', gap: 14, gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
            {d.education.map((e, i) => (
              <Reveal key={i} delay={i * 50}>
                <div style={{ border: `1px solid ${t.line}`, borderRadius: 14, padding: '16px 18px' }}>
                  <div style={{ fontFamily: t.sans, fontSize: 15.5, fontWeight: 600, overflowWrap: 'break-word' }}>
                    {e.school}
                  </div>
                  <div style={{ marginTop: 3, fontSize: 12.5, color: t.muted }}>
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
          <SectionLabel t={t} index="05">Kind words</SectionLabel>
          <div style={{ display: 'grid', gap: 14, gridTemplateColumns: compact ? '1fr' : '1fr 1fr' }}>
            {d.testimonials.map((q, i) => (
              <Reveal key={i} delay={i * 60}>
                <blockquote style={{ margin: 0, borderLeft: `2px solid ${t.accent}`, padding: '4px 0 4px 16px' }}>
                  <p style={{ margin: 0, fontFamily: t.serif, fontSize: 19, lineHeight: 1.5 }}>{q.quote}</p>
                  <footer style={{ marginTop: 8, fontSize: 11.5, letterSpacing: '0.1em', textTransform: 'uppercase', color: t.dim, fontFamily: t.sans }}>
                    {q.author}
                  </footer>
                </blockquote>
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
          padding: compact ? `46px ${gutter}px` : `80px ${gutter}px`,
          background: t.accent,
          color: t.onAccent,
          borderTop: `1px solid ${t.line}`,
        }}
      >
        <div style={{ maxWidth: 1120, margin: '0 auto' }}>
          <Reveal>
            <div style={{ fontFamily: t.sans, fontSize: 11, fontWeight: 700, letterSpacing: '0.24em', textTransform: 'uppercase', opacity: 0.72 }}>
              Contact
            </div>
            <h2
              style={{
                margin: '10px 0 0',
                fontFamily: t.sans,
                fontSize: compact ? 38 : mid ? 58 : 76,
                lineHeight: 0.94,
                letterSpacing: '-0.045em',
                textTransform: 'uppercase',
              }}
            >
              Let&rsquo;s
              <br />
              make
              <br />
              something.
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 22 }}>
              <button
                onClick={contact}
                className="pgp-btn"
                style={{ background: t.onAccent, color: t.accent, fontFamily: t.sans, textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: 11.5 }}
              >
                Send a message <ArrowUpRight size={15} />
              </button>
              {d.email && (
                <span style={{ fontSize: 13, fontWeight: 600, overflowWrap: 'anywhere' }}>{d.email}</span>
              )}
            </div>
            {d.hasLinks && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 20 }}>
                {d.github && <ContactChip t={{ ...t, muted: 'rgba(0,0,0,.65)', line: 'rgba(0,0,0,.28)' }} icon={Github} label={githubHandle(d.github)} href={d.github} />}
                {d.linkedin && <ContactChip t={{ ...t, muted: 'rgba(0,0,0,.65)', line: 'rgba(0,0,0,.28)' }} icon={Linkedin} label={linkedinHandle(d.linkedin)} href={d.linkedin} />}
                {d.website && <ContactChip t={{ ...t, muted: 'rgba(0,0,0,.65)', line: 'rgba(0,0,0,.28)' }} icon={Globe} label={prettyUrl(d.website)} href={d.website} />}
                {d.location && <ContactChip t={{ ...t, muted: 'rgba(0,0,0,.65)', line: 'rgba(0,0,0,.28)' }} icon={MapPin} label={d.location} />}
              </div>
            )}
          </Reveal>
        </div>
      </section>

      <div style={{ padding: `16px ${gutter}px`, fontSize: 11, color: t.dim, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <span>{initialsOf(d.name)} · {d.name}</span>
        <span>Built with PortfolioGenie</span>
      </div>
    </div>
  )
}

/* Small local pieces. Kept at module scope so they are stable component types. */
function ContactChip({ t, icon: Icon, label, href }) {
  const style = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    border: `1px solid ${t.line}`,
    borderRadius: 999,
    padding: '5px 11px',
    fontSize: 11.5,
    color: t.muted,
    maxWidth: '100%',
    overflowWrap: 'anywhere',
  }
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" style={style}>
      <Icon size={12} /> {label}
    </a>
  ) : (
    <span style={style}>
      <Icon size={12} /> {label}
    </span>
  )
}

