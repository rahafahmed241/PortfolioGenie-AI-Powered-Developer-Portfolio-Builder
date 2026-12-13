import { useEffect, useRef, useState } from 'react'
import { Mail, Github, Linkedin, Globe, MapPin, Phone } from 'lucide-react'
import { readableOn } from './ui'
import PremiumPortfolio, { isPremium } from './premium/PremiumPortfolio'

function hexToRgb(hex) {
  const h = (hex || '#000').replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  return [parseInt(full.slice(0, 2), 16) || 0, parseInt(full.slice(2, 4), 16) || 0, parseInt(full.slice(4, 6), 16) || 0]
}
function mix(a, b, t) {
  const A = hexToRgb(a)
  const B = hexToRgb(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`
}
function alpha(hex, a) {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${a})`
}

/**
 * Renders a portfolio. In its default mode it draws a fixed 1000px-wide design
 * (used inside scaled preview frames). Pass `fluid` to make it a real,
 * responsive page for the published address.
 */
export default function PortfolioPreview({ data, layout = 'spotlight', colors, logo, className = '', fluid = false, onContact, stickyTop }) {
  // Premium templates are real pages with their own nav, not a drawing on the
  // fixed 1000px canvas — they render themselves.
  if (isPremium(layout)) {
    return (
      <PremiumPortfolio
        layout={layout}
        data={data}
        colors={colors}
        logo={logo}
        fluid={fluid}
        onContact={onContact}
        stickyTop={stickyTop}
      />
    )
  }

  const primary = colors?.primary || '#12121A'
  const accent = colors?.accent || '#C6F04E'
  const bg = colors?.bg || '#FAF9F4'
  const ink = readableOn(bg)
  const onPrimary = readableOn(primary)

  const d = data || {}
  // Contact details are private by default: they only appear when the owner
  // switched them on for the public page.
  const showEmail = !!d.showEmail
  const showPhone = !!d.showPhone
  const projects = (d.projects || []).filter((p) => p.name)
  const experience = (d.experience || []).filter((e) => e.role || e.company)
  const education = (d.education || []).filter((e) => e.school)
  const testimonials = (d.testimonials || []).filter((t) => t.quote)
  const skills = (d.skills || []).filter(Boolean)

  const shell = { background: bg, color: ink, fontFamily: "'Inter', system-ui, sans-serif" }
  const font = "'Space Grotesk', 'Inter', sans-serif"
  const px = (m, dsk) => (fluid ? m : dsk)

  const LinkRow = () => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" style={{ color: alpha(ink, 0.68), fontSize: fluid ? 13 : 13 }}>
      {showEmail && d.links?.email && <span className="inline-flex items-center gap-1.5 break-all"><Mail size={13} />{d.links.email}</span>}
      {showPhone && d.phone && <span className="inline-flex items-center gap-1.5"><Phone size={13} />{d.phone}</span>}
      {d.links?.github && <span className="inline-flex items-center gap-1.5"><Github size={13} />{d.links.github.replace(/^https?:\/\/(www\.)?github\.com\//, '')}</span>}
      {d.links?.linkedin && <span className="inline-flex items-center gap-1.5"><Linkedin size={13} />{d.links.linkedin.replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, '')}</span>}
      {d.links?.website && <span className="inline-flex items-center gap-1.5"><Globe size={13} />{d.links.website.replace(/^https?:\/\//, '')}</span>}
      {d.location && <span className="inline-flex items-center gap-1.5"><MapPin size={13} />{d.location}</span>}
    </div>
  )

  const Chips = ({ tone = 'soft', mono }) => (
    <div className="flex flex-wrap gap-2">
      {skills.map((s) => (
        <span
          key={s}
          className="rounded-full px-3 py-1.5 font-medium"
          style={{
            fontSize: 12,
            fontFamily: mono ? "'JetBrains Mono', monospace" : undefined,
            background: tone === 'outline' ? 'transparent' : alpha(primary, 0.07),
            border: `1px solid ${alpha(primary, 0.16)}`,
            color: mix(primary, ink, 0.15),
          }}
        >
          {s}
        </span>
      ))}
    </div>
  )

  const Brand = () => (
    <div className="flex items-center gap-2.5">
      {logo ? (
        <img src={logo} alt="" className="rounded-lg object-contain" style={{ width: 36, height: 36, background: alpha(primary, 0.06) }} />
      ) : (
        <div className="rounded-lg grid place-items-center font-bold" style={{ width: 36, height: 36, background: primary, color: onPrimary, fontFamily: font, fontSize: 15 }}>
          {(d.name || 'P').trim().charAt(0).toUpperCase()}
        </div>
      )}
      <span className="font-semibold" style={{ fontFamily: font, fontSize: 14 }}>{d.name || 'Your Name'}</span>
    </div>
  )

  const Projects = ({ variant = 'row' }) => (
    <div className={variant === 'grid' ? `grid gap-4 ${fluid ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2 gap-5'}` : 'space-y-5'}>
      {projects.map((p, i) => (
        <div
          key={p.id || i}
          className="rounded-2xl p-5"
          style={{
            background: variant === 'grid' ? alpha(primary, 0.05) : 'transparent',
            border: `1px solid ${alpha(primary, variant === 'grid' ? 0.1 : 0.14)}`,
          }}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h4 className="font-semibold" style={{ fontFamily: font, fontSize: 17 }}>{p.name}</h4>
            {p.repo && <span className="shrink-0" style={{ fontSize: 11, color: mix(accent, ink, 0.35) }}>source ↗</span>}
          </div>
          <p className="mt-1.5 leading-relaxed" style={{ fontSize: 13.5, color: alpha(ink, 0.72) }}>{p.description}</p>
          {!!(p.tech || []).length && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.tech.map((t) => (
                <span key={t} className="px-2 py-0.5 rounded" style={{ fontSize: 11, background: alpha(primary, 0.08), color: mix(primary, ink, 0.2) }}>{t}</span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )

  const Experience = () => (
    <div className="space-y-4">
      {experience.map((e, i) => (
        <div key={e.id || i} className="flex gap-4">
          <div className="shrink-0 rounded" style={{ width: 2, background: alpha(primary, 0.2) }} />
          <div className="min-w-0">
            <div className="font-semibold" style={{ fontFamily: font, fontSize: 14.5 }}>
              {e.role}{e.company ? ` · ${e.company}` : ''}
            </div>
            {e.period && <div style={{ fontSize: 11.5, marginTop: 2, color: alpha(ink, 0.55) }}>{e.period}</div>}
            {e.description && <p className="mt-1.5 leading-relaxed" style={{ fontSize: 13, color: alpha(ink, 0.72) }}>{e.description}</p>}
          </div>
        </div>
      ))}
    </div>
  )

  const Testimonials = () => (
    <div className={`grid gap-4 ${fluid ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2'}`}>
      {testimonials.map((t, i) => (
        <div key={i} className="rounded-2xl p-4" style={{ background: alpha(primary, 0.05) }}>
          <p className="leading-relaxed italic" style={{ fontSize: 13, color: alpha(ink, 0.8) }}>“{t.quote}”</p>
          <div className="mt-2.5 font-medium" style={{ fontSize: 11.5, color: alpha(ink, 0.55) }}>{t.author}</div>
        </div>
      ))}
    </div>
  )

  const SectionTitle = ({ children }) => (
    <div className="flex items-center gap-3 mb-5">
      <h3 className="font-bold uppercase" style={{ fontSize: 12, letterSpacing: '0.16em', color: mix(accent, ink, 0.42), whiteSpace: 'nowrap' }}>{children}</h3>
      <div className="flex-1 h-px" style={{ background: alpha(primary, 0.14) }} />
    </div>
  )

  const Education = () => (
    <>
      {education.map((e, i) => (
        <div key={i} style={{ fontSize: 13.5, marginBottom: 6, color: alpha(ink, 0.75) }}>
          {e.degree ? `${e.degree}, ` : ''}{e.school}{e.period ? ` · ${e.period}` : ''}
        </div>
      ))}
    </>
  )

  /* ── Terminal ───────────────────────────────────── */
  if (layout === 'terminal') {
    const mono = "'JetBrains Mono', monospace"
    return (
      <div className={className} style={{ ...shell, fontFamily: mono, padding: px('24px 16px', '56px 60px'), minHeight: '100%' }}>
        <div className="rounded-xl" style={{ background: alpha(primary, 0.05), border: `1px solid ${alpha(primary, 0.16)}`, padding: px(20, 32) }}>
          <div className="flex items-center gap-2 mb-6">
            <span className="rounded-full" style={{ width: 10, height: 10, background: '#ff5f57' }} />
            <span className="rounded-full" style={{ width: 10, height: 10, background: '#febc2e' }} />
            <span className="rounded-full" style={{ width: 10, height: 10, background: '#28c840' }} />
            <span className="ml-2" style={{ fontSize: 11, color: alpha(ink, 0.45) }}>~/{d.name ? d.name.toLowerCase().replace(/\s+/g, '-') : 'portfolio'}</span>
          </div>
          <div style={{ fontSize: 12, color: accent }}>$ whoami</div>
          <h1 className="font-bold mt-2 leading-tight" style={{ fontSize: px(30, 40) }}>{d.name || 'Your Name'}</h1>
          <div className="mt-1" style={{ fontSize: 14, color: alpha(ink, 0.65) }}>
            {d.title || 'Your Title'} · {d.specialty || 'Specialty'} · {d.level || 'Level'}
          </div>
          <p className="mt-5 leading-relaxed" style={{ fontSize: 13.5, color: alpha(ink, 0.78), maxWidth: 640 }}>{d.bio || 'Your bio will appear here.'}</p>
          <div className="mt-5"><LinkRow /></div>
        </div>

        <div className={`mt-8 grid gap-8 ${fluid ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-2'}`}>
          <div>
            <div className="mb-3" style={{ fontSize: 12, color: accent }}>$ ls skills/</div>
            <Chips mono />
          </div>
          <div>
            <div className="mb-3" style={{ fontSize: 12, color: accent }}>$ cat experience.log</div>
            <Experience />
          </div>
        </div>

        {!!projects.length && (
          <div className="mt-8">
            <div className="mb-3" style={{ fontSize: 12, color: accent }}>$ ls projects/</div>
            <Projects />
          </div>
        )}

        {!!education.length && (
          <div className="mt-8">
            <div className="mb-3" style={{ fontSize: 12, color: accent }}>$ cat education.md</div>
            <Education />
          </div>
        )}
        {!!testimonials.length && <div className="mt-8"><Testimonials /></div>}
      </div>
    )
  }

  /* ── Sidebar ────────────────────────────────────── */
  if (layout === 'sidebar') {
    return (
      <div className={className} style={{ ...shell, minHeight: '100%' }}>
        <div className={fluid ? 'flex flex-col lg:flex-row' : 'flex'}>
          <aside
            className={`shrink-0 ${fluid ? 'lg:w-[340px]' : ''}`}
            style={{
              width: fluid ? undefined : 340,
              background: alpha(primary, 0.05),
              borderRight: fluid ? 'none' : `1px solid ${alpha(primary, 0.12)}`,
              borderBottom: fluid ? `1px solid ${alpha(primary, 0.12)}` : 'none',
              padding: px(20, 40),
            }}
          >
            <div className="mb-8"><Brand /></div>
            <h1 className="font-bold leading-tight" style={{ fontFamily: font, fontSize: px(26, 30) }}>{d.name || 'Your Name'}</h1>
            <div className="mt-2" style={{ fontSize: 13, color: mix(accent, ink, 0.45) }}>{d.title || 'Your Title'}</div>
            <div className="mt-1" style={{ fontSize: 12.5, color: alpha(ink, 0.55) }}>{d.specialty} · {d.level}</div>
            <div className="mt-6"><LinkRow /></div>
            {!!skills.length && (
              <div className="mt-8">
                <div className="font-bold uppercase mb-3" style={{ fontSize: 11, letterSpacing: '0.14em', color: alpha(ink, 0.45) }}>Skills</div>
                <Chips />
              </div>
            )}
            {!!education.length && (
              <div className="mt-8">
                <div className="font-bold uppercase mb-3" style={{ fontSize: 11, letterSpacing: '0.14em', color: alpha(ink, 0.45) }}>Education</div>
                {education.map((e, i) => (
                  <div key={i} className="mb-2" style={{ fontSize: 12.5, color: alpha(ink, 0.7) }}>
                    <div className="font-semibold">{e.school}</div>
                    <div style={{ color: alpha(ink, 0.55) }}>{e.degree} {e.period}</div>
                  </div>
                ))}
              </div>
            )}
          </aside>
          <main className="flex-1 min-w-0" style={{ padding: px(20, 40) }}>
            <SectionTitle>About</SectionTitle>
            <p className="leading-relaxed" style={{ fontSize: 14, color: alpha(ink, 0.8), lineHeight: 1.75 }}>{d.bio || 'Your bio will appear here.'}</p>
            {!!projects.length && <div className="mt-9"><SectionTitle>Projects</SectionTitle><Projects variant="grid" /></div>}
            {!!experience.length && <div className="mt-9"><SectionTitle>Experience</SectionTitle><Experience /></div>}
            {!!testimonials.length && <div className="mt-9"><SectionTitle>Kind words</SectionTitle><Testimonials /></div>}
          </main>
        </div>
      </div>
    )
  }

  /* ── Minimal ────────────────────────────────────── */
  if (layout === 'minimal') {
    return (
      <div className={className} style={{ ...shell, padding: px('40px 0', '64px 0') }}>
        <div className="mx-auto" style={{ maxWidth: 620, paddingLeft: fluid ? 20 : 0, paddingRight: fluid ? 20 : 0 }}>
          <h1 className="font-semibold leading-tight" style={{ fontFamily: font, fontSize: px(32, 40), lineHeight: 1.05 }}>{d.name || 'Your Name'}</h1>
          <div className="mt-3" style={{ fontSize: 14, color: alpha(ink, 0.6) }}>{d.title || 'Your Title'} — {d.specialty}</div>
          <p className="mt-7" style={{ fontSize: 14.5, color: alpha(ink, 0.8), lineHeight: 1.8 }}>{d.bio || 'Your bio will appear here.'}</p>
          <div className="mt-6"><LinkRow /></div>
          <div className="mt-10 h-px" style={{ background: alpha(primary, 0.14) }} />
          {!!projects.length && <div className="mt-10"><SectionTitle>Selected work</SectionTitle><Projects /></div>}
          {!!experience.length && <div className="mt-10"><SectionTitle>Experience</SectionTitle><Experience /></div>}
          {!!skills.length && <div className="mt-10"><SectionTitle>Toolkit</SectionTitle><Chips tone="outline" /></div>}
          {!!education.length && <div className="mt-10"><SectionTitle>Education</SectionTitle><Education /></div>}
          {!!testimonials.length && <div className="mt-10"><SectionTitle>Kind words</SectionTitle><Testimonials /></div>}
        </div>
      </div>
    )
  }

  /* ── Grid ───────────────────────────────────────── */
  if (layout === 'grid') {
    return (
      <div className={className} style={{ ...shell, minHeight: '100%' }}>
        <header
          className={`flex gap-6 ${fluid ? 'flex-col md:flex-row md:items-start md:justify-between' : 'items-start justify-between'}`}
          style={{ background: primary, color: onPrimary, padding: px(20, 40) }}
        >
          <div>
            <h1 className="font-bold leading-tight" style={{ fontFamily: font, fontSize: px(28, 36) }}>{d.name || 'Your Name'}</h1>
            <div className="mt-1.5" style={{ fontSize: 14, opacity: 0.8 }}>{d.title || 'Your Title'} · {d.specialty}</div>
            <div className="mt-5 leading-relaxed" style={{ fontSize: 13.5, opacity: 0.88, maxWidth: 520 }}>{d.bio || 'Your bio will appear here.'}</div>
          </div>
          <div className={`space-y-1 ${fluid ? 'md:text-right' : 'text-right'}`} style={{ fontSize: 12.5, opacity: 0.82 }}>
            {showEmail && d.links?.email && <div className="break-all">{d.links.email}</div>}
            {showPhone && d.phone && <div>{d.phone}</div>}
            {d.links?.github && <div>{d.links.github.replace(/^https?:\/\/(www\.)?github\.com\//, 'github.com/')}</div>}
            {d.links?.linkedin && <div>{d.links.linkedin.replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, 'linkedin.com/in/')}</div>}
            {d.links?.website && <div>{d.links.website.replace(/^https?:\/\//, '')}</div>}
            {d.location && <div>{d.location}</div>}
          </div>
        </header>
        <div style={{ padding: px(20, 40) }}>
          {!!skills.length && (
            <div className="flex flex-wrap gap-2 mb-3">
              {skills.map((s) => (
                <span key={s} className="rounded-full px-3 py-1.5 font-medium" style={{ background: primary, color: onPrimary, fontSize: 12 }}>{s}</span>
              ))}
            </div>
          )}
          {!!projects.length && <div className="mt-8"><SectionTitle>Projects</SectionTitle><Projects variant="grid" /></div>}
          {!!experience.length && <div className="mt-8"><SectionTitle>Experience</SectionTitle><Experience /></div>}
          {!!education.length && <div className="mt-8"><SectionTitle>Education</SectionTitle><Education /></div>}
          {!!testimonials.length && <div className="mt-8"><SectionTitle>Kind words</SectionTitle><Testimonials /></div>}
        </div>
      </div>
    )
  }

  /* ── Spotlight (default) ────────────────────────── */
  return (
    <div className={className} style={{ ...shell, minHeight: '100%' }}>
      <div style={{ padding: px('24px 20px 20px', '40px 40px 32px'), borderBottom: `1px solid ${alpha(primary, 0.12)}` }}>
        <div className="flex items-center justify-between mb-8">
          <Brand />
          <div className="font-semibold uppercase" style={{ fontSize: 12, letterSpacing: '0.14em', color: alpha(ink, 0.45) }}>Portfolio</div>
        </div>
        <div className="rounded-full mb-6" style={{ width: 70, height: 7, background: accent }} />
        <h1 className="font-bold" style={{ fontFamily: font, fontSize: px(34, 52), lineHeight: 0.98, letterSpacing: '-0.03em' }}>{d.name || 'Your Name'}</h1>
        <div className="mt-3" style={{ fontSize: px(15, 17), color: mix(primary, ink, 0.25) }}>
          {d.title || 'Your Title'}{d.specialty ? ` — ${d.specialty}` : ''}
        </div>
        <div className="mt-5"><LinkRow /></div>
      </div>
      <div
        className={`grid gap-8 ${fluid ? 'grid-cols-1 lg:grid-cols-[1.6fr_1fr] lg:gap-10' : 'grid-cols-[1.6fr_1fr] gap-10'}`}
        style={{ padding: px('20px', 40) }}
      >
        <div>
          <p className="leading-relaxed" style={{ fontSize: 15, color: alpha(ink, 0.82), lineHeight: 1.75 }}>{d.bio || 'Your bio will appear here.'}</p>
          {!!projects.length && <div className="mt-9"><SectionTitle>Selected work</SectionTitle><Projects /></div>}
        </div>
        <div>
          {!!skills.length && <div className="mb-8"><SectionTitle>Skills</SectionTitle><Chips /></div>}
          {!!experience.length && <div className="mb-8"><SectionTitle>Experience</SectionTitle><Experience /></div>}
          {!!education.length && <div><SectionTitle>Education</SectionTitle><Education /></div>}
        </div>
      </div>
      {!!testimonials.length && (
        <div style={{ padding: px('0 20px 24px', '0 40px 40px') }}><SectionTitle>Kind words</SectionTitle><Testimonials /></div>
      )}
    </div>
  )
}

/** Scales the 1000px-wide design to fit its container (thumbnails, live preview). */
export function PreviewFrame({ children, className = '', design = 'dark', style }) {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver((entries) => setW(entries[0].contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  const scale = w ? w / 1000 : 0
  return (
    <div
      ref={ref}
      className={`relative overflow-hidden ${className}`}
      style={{ background: design === 'dark' ? '#0d0d14' : '#fff', ...style }}
    >
      {scale > 0 && (
        // Absolute, not in flow. The 1000px design is a fixed-width canvas that is
        // scaled down to fit; if it stays in flow its 1000px width becomes the
        // container's intrinsic minimum, and that minimum is what used to make the
        // whole column (and every card around it) wider than a phone screen.
        // Taken out of flow it contributes no width, so the frame is always exactly
        // as wide as its parent and nothing can be pushed sideways.
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 1000,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}
