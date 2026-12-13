import React from 'react'
import { periodLabel } from '../../data/validation'
import { pdfTemplate } from '../../data/pdfTemplates'

/* ────────────────────────────────────────────────────────────
   These are REAL A4 sheets, measured in millimetres, rendered on
   screen and exported as-is — so the file cannot drift from what
   the person approved. Everything is static: no animation here.
   ──────────────────────────────────────────────────────────── */

const SERIF = "'Instrument Serif', Georgia, 'Times New Roman', serif"
const SANS = "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
const MONO = "'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace"

const DOC_W = 210
// 0.6mm under a true A4 height, so sub-pixel rounding can never spill a sheet
// onto a second page and double the page count.
const DOC_H = 296.4
const SLIDE_W = 297
const SLIDE_H = 209.4

const RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/

export function dirOf(data) {
  return RTL_RE.test(`${data?.name || ''} ${data?.title || ''} ${data?.bio || ''}`) ? 'rtl' : 'ltr'
}

/* ── colour maths ───────────────────────────────── */

function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '').trim()
  if (h.length === 3) {
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)]
  }
  if (h.length >= 6) {
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  return [18, 18, 26]
}

function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Documents stay printable: a dark palette becomes white paper with dark ink. */
function docPalette(colors) {
  const bg = colors?.bg || '#FAF9F4'
  const onDark = luminance(bg) < 0.45
  const ink = onDark ? '#141419' : colors?.primary || '#12121A'
  const accent = colors?.accent || '#C6F04E'
  return {
    onDark,
    paper: onDark ? '#FFFFFF' : bg,
    ink,
    accent,
    accentSafe: luminance(accent) > 0.72 ? ink : accent,
    body: rgba(ink, 0.8),
    muted: rgba(ink, 0.52),
    faint: rgba(ink, 0.36),
    rule: rgba(ink, 0.14),
    wash: rgba(ink, 0.055),
    chip: rgba(ink, 0.07),
  }
}

/** Slides keep the whole palette, because they are looked at, not printed. */
function slidePalette(colors) {
  const bg = colors?.bg || '#0E0E16'
  const onDark = luminance(bg) < 0.45
  const ink = onDark ? colors?.primary || '#F2EFE4' : colors?.primary || '#141419'
  const accent = colors?.accent || '#B8FF3C'
  return {
    onDark,
    bg,
    ink: luminance(ink) > 0.72 === onDark ? ink : onDark ? '#F2EFE4' : '#141419',
    accent,
    accentSafe: luminance(accent) > 0.6 ? (onDark ? bg : ink) : accent,
    body: rgba(onDark ? '#FFFFFF' : '#000000', 0.72),
    muted: rgba(onDark ? '#FFFFFF' : '#000000', 0.48),
    rule: rgba(onDark ? '#FFFFFF' : '#000000', 0.16),
    card: rgba(onDark ? '#FFFFFF' : '#000000', 0.05),
    cardStrong: rgba(onDark ? '#FFFFFF' : '#000000', 0.09),
  }
}

/* ── text helpers ───────────────────────────────── */

export function chunkText(text, max = 780) {
  const t = String(text || '').trim()
  if (!t) return []
  if (t.length <= max) return [t]
  const parts = []
  let rest = t
  let guard = 0
  while (rest.length > max && guard < 40) {
    guard += 1
    let cut = rest.lastIndexOf('. ', max)
    if (cut < max * 0.5) cut = rest.lastIndexOf(' ', max)
    if (cut < max * 0.5) cut = max
    else cut += 1
    parts.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) parts.push(rest)
  return parts
}

export function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '·'
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
}

function contactRows(data) {
  return [
    data?.links?.email && { label: 'Email', value: data.links.email },
    data?.phone && { label: 'Phone', value: data.phone },
    data?.links?.website && { label: 'Website', value: data.links.website },
    data?.links?.github && { label: 'GitHub', value: data.links.github },
    data?.links?.linkedin && { label: 'LinkedIn', value: data.links.linkedin },
    data?.location && { label: 'Location', value: data.location },
  ].filter(Boolean)
}

function projectLinks(p) {
  return [p?.url, p?.repo].filter(Boolean)
}

/* ── page model ─────────────────────────────────── */

function projectGroups(projects) {
  const groups = []
  let current = []
  for (const pr of projects) {
    const long = String(pr?.description || '').length > 520
    if (long) {
      if (current.length) {
        groups.push(current)
        current = []
      }
      groups.push([pr])
      continue
    }
    current.push(pr)
    if (current.length === 2) {
      groups.push(current)
      current = []
    }
  }
  if (current.length) groups.push(current)
  return groups
}

export function docPages(data) {
  const bio = chunkText(data?.bio, 780)
  const projects = (data?.projects || []).filter((p) => p?.name || p?.description)
  const exp = (data?.experience || []).filter((e) => e?.role || e?.company)
  const edu = (data?.education || []).filter((e) => e?.school)
  const quotes = (data?.testimonials || []).filter((t) => t?.quote || t?.author)

  const pages = [{ t: 'intro', text: bio[0] || '', of: bio.length }]
  bio.slice(1).forEach((text) => pages.push({ t: 'bio', text }))
  for (const items of projectGroups(projects)) pages.push({ t: 'projects', items })
  if (exp.length || edu.length) pages.push({ t: 'history' })
  if (quotes.length) pages.push({ t: 'quotes' })
  pages.push({ t: 'contact' })
  return pages
}

export function slidePages(templateId, data) {
  const id = pdfTemplate(templateId).id
  const per = id === 'grid' ? 4 : id === 'gallery' ? 2 : 1
  const projects = (data?.projects || []).filter((p) => p?.name || p?.description)
  const exp = (data?.experience || []).filter((e) => e?.role || e?.company)
  const edu = (data?.education || []).filter((e) => e?.school)
  const quotes = (data?.testimonials || []).filter((t) => t?.quote)

  const slides = [{ t: 'title' }, { t: 'about' }]
  if ((data?.skills || []).length) slides.push({ t: 'skills' })
  for (let i = 0; i < projects.length; i += per) {
    slides.push({ t: 'projects', items: projects.slice(i, i + per), start: i })
  }
  if (exp.length || edu.length) slides.push({ t: 'history' })
  if (quotes.length) slides.push({ t: 'quote', item: quotes[0] })
  slides.push({ t: 'contact' })
  return slides.slice(0, 14)
}

export function pagesOf(templateId, data) {
  return pdfTemplate(templateId).kind === 'slide' ? slidePages(templateId, data) : docPages(data)
}

/* ── sheet shell ────────────────────────────────── */

function Sheet({ w, h, bg, ink, dir, last, children }) {
  return (
    <div
      dir={dir}
      style={{
        width: `${w}mm`,
        height: `${h}mm`,
        background: bg,
        color: ink,
        overflow: 'hidden',
        position: 'relative',
        boxSizing: 'border-box',
        fontFamily: SANS,
        breakAfter: last ? 'auto' : 'page',
        pageBreakAfter: last ? 'auto' : 'always',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {children}
    </div>
  )
}

/* ── document building blocks ───────────────────── */

function DocHeading({ index, title, p, serif, size = '5.6mm' }) {
  return (
    <div style={{ marginBottom: '5mm' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '3mm' }}>
        {index ? (
          <span style={{ fontFamily: MONO, fontSize: '2.5mm', letterSpacing: '0.16em', color: p.faint }}>
            {index}
          </span>
        ) : null}
        <span style={{ flex: 1, height: '0.2mm', background: p.rule }} />
      </div>
      <div
        style={{
          fontFamily: serif ? SERIF : SANS,
          fontWeight: serif ? 400 : 600,
          fontSize: size,
          lineHeight: 1.08,
          marginTop: '2.5mm',
          letterSpacing: serif ? '0.005em' : '-0.01em',
        }}
      >
        {title}
      </div>
    </div>
  )
}

function DocBody({ children, p, size = '3.1mm', gap = 0 }) {
  return (
    <div
      style={{
        fontSize: size,
        lineHeight: 1.62,
        color: p.body,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        marginTop: gap ? `${gap}mm` : 0,
      }}
    >
      {children}
    </div>
  )
}

function DocChips({ items, p, max = 22 }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5mm' }}>
      {items.slice(0, max).map((s) => (
        <span
          key={s}
          style={{
            fontSize: '2.7mm',
            padding: '1.1mm 2.3mm',
            borderRadius: '1.1mm',
            background: p.chip,
            color: p.body,
            maxWidth: '46mm',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            textOverflow: 'ellipsis',
          }}
        >
          {s}
        </span>
      ))}
    </div>
  )
}

function DocProject({ pr, p, serif }) {
  const tech = (pr?.tech || []).filter(Boolean)
  const links = projectLinks(pr)
  const desc = chunkText(pr?.description, 1100).join(' ')
  return (
    <div style={{ marginBottom: '7mm' }}>
      <div
        style={{
          fontFamily: serif ? SERIF : SANS,
          fontWeight: serif ? 400 : 600,
          fontSize: '4.4mm',
          lineHeight: 1.15,
        }}
      >
        {pr?.name || 'Untitled project'}
      </div>
      {tech.length > 0 && (
        <div style={{ fontFamily: MONO, fontSize: '2.4mm', letterSpacing: '0.04em', color: p.muted, marginTop: '1.2mm' }}>
          {tech.join('  ·  ')}
        </div>
      )}
      {desc ? <DocBody p={p} gap={2}>{desc}</DocBody> : null}
      {links.length > 0 && (
        <div style={{ fontFamily: MONO, fontSize: '2.4mm', color: p.muted, marginTop: '1.6mm', overflowWrap: 'anywhere' }}>
          {links.join('   ')}
        </div>
      )}
    </div>
  )
}

function DocHistory({ data, p, serif }) {
  const exp = (data?.experience || []).filter((e) => e?.role || e?.company)
  const edu = (data?.education || []).filter((e) => e?.school)
  return (
    <>
      {exp.length > 0 && (
        <div style={{ marginBottom: '7mm' }}>
          <DocHeading index="04" title="Experience" p={p} serif={serif} />
          {exp.slice(0, 7).map((e, i) => (
            <div key={i} style={{ marginBottom: '4mm' }}>
              <div style={{ fontSize: '3.4mm', fontWeight: 600 }}>{e.role || '—'}</div>
              <div style={{ fontSize: '2.9mm', color: p.muted, marginTop: '0.6mm' }}>
                {[e.company, periodLabel(e)].filter(Boolean).join('  ·  ')}
              </div>
              {e.description ? (
                <div style={{ fontSize: '2.9mm', lineHeight: 1.55, color: p.body, marginTop: '1.4mm' }}>
                  {chunkText(e.description, 300).join(' ')}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
      {edu.length > 0 && (
        <div>
          <DocHeading index="05" title="Education" p={p} serif={serif} />
          {edu.slice(0, 5).map((e, i) => (
            <div key={i} style={{ marginBottom: '3mm' }}>
              <div style={{ fontSize: '3.4mm', fontWeight: 600 }}>{e.degree || e.school}</div>
              <div style={{ fontSize: '2.9mm', color: p.muted, marginTop: '0.6mm' }}>
                {[e.degree ? e.school : '', periodLabel(e)].filter(Boolean).join('  ·  ')}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function DocQuotes({ data, p, serif }) {
  const quotes = (data?.testimonials || []).filter((t) => t?.quote || t?.author)
  return (
    <>
      <DocHeading index="06" title="Kind words" p={p} serif={serif} />
      {quotes.slice(0, 4).map((q, i) => (
        <div key={i} style={{ marginBottom: '6mm', paddingInlineStart: '4mm', borderInlineStart: `0.6mm solid ${p.accent}` }}>
          <div style={{ fontSize: '3.3mm', lineHeight: 1.55, fontStyle: 'italic', color: p.body }}>
            {chunkText(q.quote, 340).join(' ')}
          </div>
          {q.author ? <div style={{ fontSize: '2.7mm', color: p.muted, marginTop: '1.4mm' }}>— {q.author}</div> : null}
        </div>
      ))}
    </>
  )
}

function DocContactPage({ data, p, serif, qr }) {
  const rows = contactRows(data)
  return (
    <>
      {qr ? (
        <img
          src={qr}
          alt=""
          style={{
            position: 'absolute',
            insetInlineEnd: '11mm',
            bottom: '11mm',
            width: '24mm',
            height: '24mm',
            background: '#FFFFFF',
            padding: '1.5mm',
            borderRadius: '1mm',
          }}
        />
      ) : null}
      <DocHeading index="07" title="Get in touch" p={p} serif={serif} size="7mm" />
      {rows.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3mm' }}>
          {rows.map((r) => (
            <div key={r.label} style={{ display: 'flex', gap: '4mm', alignItems: 'baseline' }}>
              <div style={{ width: '22mm', flex: '0 0 auto', fontFamily: MONO, fontSize: '2.4mm', letterSpacing: '0.12em', textTransform: 'uppercase', color: p.faint }}>
                {r.label}
              </div>
              <div style={{ fontSize: '3.2mm', color: p.body, overflowWrap: 'anywhere', minWidth: 0 }}>{r.value}</div>
            </div>
          ))}
        </div>
      ) : (
        <DocBody p={p}>Contact details were not added to this portfolio.</DocBody>
      )}
    </>
  )
}

/* The body of one document page, shared by the three document designs. */
function DocContent({ page, data, p, variant, qr }) {
  const serif = variant === 'editorial'
  const skills = (data?.skills || []).filter(Boolean)
  const big = variant === 'editorial' ? '7.4mm' : '6mm'

  if (page.t === 'intro') {
    if (variant === 'compact') {
      return (
        <div style={{ display: 'flex', gap: '9mm' }}>
          <div style={{ flex: '1 1 58%', minWidth: 0 }}>
            <DocHeading index="01" title="About me" p={p} serif={false} />
            {page.text ? <DocBody p={p}>{page.text}</DocBody> : <DocBody p={p}>No summary yet.</DocBody>}
          </div>
          <div style={{ flex: '1 1 42%', minWidth: 0 }}>
            {skills.length > 0 && (
              <>
                <DocHeading index="02" title="Skills" p={p} serif={false} size="4.6mm" />
                <DocChips items={skills} p={p} />
              </>
            )}
          </div>
        </div>
      )
    }
    return (
      <>
        {variant === 'editorial' && (
          <div style={{ marginBottom: '9mm' }}>
            <div style={{ fontFamily: SERIF, fontSize: '13mm', lineHeight: 1.02, letterSpacing: '-0.01em' }}>
              {data?.name || 'Your name'}
            </div>
            <div style={{ fontSize: '3.2mm', letterSpacing: '0.18em', textTransform: 'uppercase', color: p.muted, marginTop: '3mm' }}>
              {[data?.title, data?.specialty].filter(Boolean).join('  ·  ')}
            </div>
            <div style={{ height: '0.5mm', background: p.accentSafe, width: '26mm', marginTop: '5mm' }} />
          </div>
        )}
        <DocHeading index="01" title="About me" p={p} serif={serif} size={big} />
        {page.text ? <DocBody p={p} size={variant === 'editorial' ? '3.3mm' : '3.1mm'}>{page.text}</DocBody> : <DocBody p={p}>No summary yet.</DocBody>}
        {variant === 'editorial' && skills.length > 0 && (
          <div style={{ marginTop: '10mm' }}>
            <DocHeading index="02" title="Skills" p={p} serif={serif} size="5.2mm" />
            <DocChips items={skills} p={p} />
          </div>
        )}
      </>
    )
  }

  if (page.t === 'bio') {
    return (
      <>
        <DocHeading index="01" title="About me, continued" p={p} serif={serif} size="4.6mm" />
        <DocBody p={p}>{page.text}</DocBody>
      </>
    )
  }

  if (page.t === 'projects') {
    return (
      <>
        <DocHeading index="03" title="Selected work" p={p} serif={serif} size={big} />
        {page.items.map((pr, i) => (
          <DocProject key={i} pr={pr} p={p} serif={serif} />
        ))}
      </>
    )
  }

  if (page.t === 'history') return <DocHistory data={data} p={p} serif={serif} />
  if (page.t === 'quotes') return <DocQuotes data={data} p={p} serif={serif} />
  return <DocContactPage data={data} p={p} serif={serif} qr={qr} />
}

/* ── document design 1: Column ──────────────────── */

function DocColumn({ pages, data, p, dir, logo, qr }) {
  const rows = contactRows(data).slice(0, 5)
  const skills = (data?.skills || []).filter(Boolean).slice(0, 16)
  const photo = data?.photo || logo
  return pages.map((page, i) => (
    <Sheet key={i} w={DOC_W} h={DOC_H} bg={p.paper} ink={p.ink} dir={dir} last={i === pages.length - 1}>
      <div style={{ display: 'flex', height: '100%' }}>
        <aside
          style={{
            width: '34%',
            flex: '0 0 auto',
            background: p.wash,
            borderInlineEnd: `0.3mm solid ${p.rule}`,
            padding: '16mm 7mm',
            display: 'flex',
            flexDirection: 'column',
            gap: '7mm',
            overflow: 'hidden',
          }}
        >
          {photo ? (
            <img
              src={photo}
              alt=""
              style={{ width: '26mm', height: '26mm', objectFit: 'cover', borderRadius: '2.5mm', display: 'block' }}
            />
          ) : (
            <div
              style={{
                width: '26mm',
                height: '26mm',
                borderRadius: '2.5mm',
                background: p.accentSafe,
                color: p.paper,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '9mm',
                fontWeight: 600,
                letterSpacing: '0.02em',
              }}
            >
              {initialsOf(data?.name)}
            </div>
          )}
          <div>
            <div style={{ fontFamily: SERIF, fontSize: '7.2mm', lineHeight: 1.06 }}>{data?.name || 'Your name'}</div>
            <div style={{ fontSize: '2.8mm', letterSpacing: '0.1em', textTransform: 'uppercase', color: p.muted, marginTop: '2.5mm', lineHeight: 1.5 }}>
              {[data?.title, data?.level].filter(Boolean).join(' · ')}
            </div>
            <div style={{ height: '0.4mm', width: '14mm', background: p.accentSafe, marginTop: '4mm' }} />
          </div>
          {rows.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2.6mm' }}>
              <div style={{ fontFamily: MONO, fontSize: '2.3mm', letterSpacing: '0.14em', color: p.faint }}>CONTACT</div>
              {rows.map((r) => (
                <div key={r.label}>
                  <div style={{ fontSize: '2.3mm', color: p.faint, letterSpacing: '0.04em' }}>{r.label}</div>
                  <div style={{ fontSize: '2.8mm', color: p.body, overflowWrap: 'anywhere', marginTop: '0.4mm' }}>{r.value}</div>
                </div>
              ))}
            </div>
          )}
          {skills.length > 0 && (
            <div>
              <div style={{ fontFamily: MONO, fontSize: '2.3mm', letterSpacing: '0.14em', color: p.faint, marginBottom: '2.5mm' }}>
                SKILLS
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.6mm' }}>
                {skills.map((s) => (
                  <div key={s} style={{ fontSize: '2.8mm', color: p.body, display: 'flex', gap: '2mm', alignItems: 'baseline' }}>
                    <span style={{ width: '1.4mm', height: '1.4mm', background: p.accentSafe, flex: '0 0 auto', marginTop: '0.6mm' }} />
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{s}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
        <div style={{ flex: 1, minWidth: 0, padding: '16mm 11mm', overflow: 'hidden' }}>
          <DocContent page={page} data={data} p={p} variant="column" qr={qr} />
        </div>
      </div>
    </Sheet>
  ))
}

/* ── document design 2: Editorial ───────────────── */

function DocEditorial({ pages, data, p, dir, logo, qr }) {
  const photo = data?.photo || logo
  return pages.map((page, i) => (
    <Sheet key={i} w={DOC_W} h={DOC_H} bg={p.paper} ink={p.ink} dir={dir} last={i === pages.length - 1}>
      <div style={{ padding: '20mm 18mm', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {i === 0 && photo ? (
          <img
            src={photo}
            alt=""
            style={{
              position: 'absolute',
              top: '18mm',
              insetInlineEnd: '18mm',
              width: '24mm',
              height: '30mm',
              objectFit: 'cover',
              borderRadius: '1mm',
            }}
          />
        ) : null}
        <div style={{ flex: 1, minHeight: 0, paddingInlineEnd: i === 0 && photo ? '30mm' : 0 }}>
          <DocContent page={page} data={data} p={p} variant="editorial" qr={qr} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `0.2mm solid ${p.rule}`, paddingTop: '3mm' }}>
          <span style={{ fontFamily: SERIF, fontSize: '3.2mm', color: p.muted }}>{data?.name || ''}</span>
          <span style={{ fontFamily: MONO, fontSize: '2.3mm', color: p.faint }}>{i + 1} / {pages.length}</span>
        </div>
      </div>
    </Sheet>
  ))
}

/* ── document design 3: Compact ─────────────────── */

function DocCompact({ pages, data, p, dir, logo, qr }) {
  const rows = contactRows(data).slice(0, 4)
  const photo = data?.photo || logo
  return pages.map((page, i) => (
    <Sheet key={i} w={DOC_W} h={DOC_H} bg={p.paper} ink={p.ink} dir={dir} last={i === pages.length - 1}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <header
          style={{
            background: p.wash,
            borderBottom: `0.3mm solid ${p.rule}`,
            padding: '9mm 13mm',
            display: 'flex',
            alignItems: 'center',
            gap: '6mm',
          }}
        >
          {photo ? (
            <img src={photo} alt="" style={{ width: '15mm', height: '15mm', objectFit: 'cover', borderRadius: '1.5mm', flex: '0 0 auto' }} />
          ) : (
            <div
              style={{
                width: '15mm',
                height: '15mm',
                borderRadius: '1.5mm',
                background: p.accentSafe,
                color: p.paper,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '5.4mm',
                fontWeight: 600,
                flex: '0 0 auto',
              }}
            >
              {initialsOf(data?.name)}
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '6.2mm', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.05 }}>
              {data?.name || 'Your name'}
            </div>
            <div style={{ fontSize: '2.9mm', color: p.muted, marginTop: '1.2mm' }}>
              {[data?.title, data?.specialty].filter(Boolean).join('  ·  ')}
            </div>
          </div>
          <div style={{ textAlign: 'end', display: 'flex', flexDirection: 'column', gap: '1mm', flex: '0 0 auto', maxWidth: '62mm' }}>
            {rows.map((r) => (
              <div key={r.label} style={{ fontSize: '2.5mm', color: p.muted, overflowWrap: 'anywhere' }}>
                {r.value}
              </div>
            ))}
          </div>
        </header>
        <div style={{ flex: 1, minHeight: 0, padding: '12mm 13mm', overflow: 'hidden' }}>
          <DocContent page={page} data={data} p={p} variant="compact" qr={qr} />
        </div>
        <div style={{ padding: '0 13mm 8mm', display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: MONO, fontSize: '2.2mm', color: p.faint }}>{data?.name || ''}</span>
          <span style={{ fontFamily: MONO, fontSize: '2.2mm', color: p.faint }}>{i + 1} / {pages.length}</span>
        </div>
      </div>
    </Sheet>
  ))
}

/* ── slide building blocks ──────────────────────── */

function SlideFrame({ p, index, total, label, children, pad = '16mm' }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: pad }}>
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>{children}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '5mm' }}>
        <span style={{ fontFamily: MONO, fontSize: '2.6mm', letterSpacing: '0.14em', color: p.muted }}>{label}</span>
        <span style={{ fontFamily: MONO, fontSize: '2.6mm', color: p.muted }}>
          {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
      </div>
    </div>
  )
}

function SlideKicker({ children, p }) {
  return (
    <div style={{ fontFamily: MONO, fontSize: '2.7mm', letterSpacing: '0.22em', color: p.muted, marginBottom: '5mm' }}>
      {String(children || '').toUpperCase()}
    </div>
  )
}

function SlideTitle({ children, p, size = '15mm' }) {
  return (
    <div style={{ fontFamily: SERIF, fontSize: size, lineHeight: 1.02, letterSpacing: '-0.015em', color: p.ink }}>
      {children}
    </div>
  )
}

function SlideText({ children, p, size = '3.6mm', gap = '4mm' }) {
  return (
    <div style={{ fontSize: size, lineHeight: 1.6, color: p.body, marginTop: gap, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {children}
    </div>
  )
}

function SlidePhoto({ src, p, style, label }) {
  if (src) {
    return (
      <img
        src={src}
        alt=""
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', borderRadius: '3mm', ...style }}
      />
    )
  }
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        borderRadius: '3mm',
        background: p.cardStrong,
        border: `0.3mm dashed ${p.rule}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '2.8mm',
        letterSpacing: '0.12em',
        textTransform: 'uppercase',
        color: p.muted,
        ...style,
      }}
    >
      {label || 'No image yet'}
    </div>
  )
}

/* ── slide design 1: Stage (dark, one thing per slide) ── */

function StageDeck({ slides, data, p, dir, qr }) {
  const total = slides.length
  return slides.map((s, i) => (
    <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={i === total - 1}>
      {s.t === 'title' ? (
        <div style={{ display: 'flex', height: '100%' }}>
          <div style={{ flex: '1 1 56%', minWidth: 0, padding: '22mm 14mm 18mm 20mm', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ fontFamily: MONO, fontSize: '2.8mm', letterSpacing: '0.24em', color: p.accentSafe, marginBottom: '6mm' }}>
              {String(data?.specialty || 'PORTFOLIO').toUpperCase()}
            </div>
            <div style={{ fontFamily: SERIF, fontSize: '20mm', lineHeight: 0.98, letterSpacing: '-0.02em' }}>
              {data?.name || 'Your name'}
            </div>
            <div style={{ fontSize: '4mm', color: p.body, marginTop: '6mm', lineHeight: 1.4 }}>
              {[data?.title, data?.location].filter(Boolean).join('  ·  ')}
            </div>
            <div style={{ height: '0.6mm', width: '30mm', background: p.accent, marginTop: '8mm' }} />
          </div>
          <div style={{ flex: '1 1 44%', minWidth: 0, padding: '14mm 14mm 14mm 0' }}>
            <SlidePhoto src={data?.photo} p={p} label="Add a photo" style={{ borderRadius: '4mm' }} />
          </div>
        </div>
      ) : s.t === 'about' ? (
        <SlideFrame p={p} index={i} total={total} label="About">
          <SlideKicker p={p}>About</SlideKicker>
          <SlideText p={p} size="4.6mm" gap="0">
            {chunkText(data?.bio, 560)[0] || 'No summary yet.'}
          </SlideText>
        </SlideFrame>
      ) : s.t === 'skills' ? (
        <SlideFrame p={p} index={i} total={total} label="Skills">
          <SlideKicker p={p}>Skills</SlideKicker>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3mm' }}>
            {(data?.skills || []).slice(0, 16).map((sk) => (
              <span
                key={sk}
                style={{
                  fontSize: '3.4mm',
                  padding: '2mm 3.6mm',
                  borderRadius: '8mm',
                  background: p.card,
                  border: `0.3mm solid ${p.rule}`,
                  color: p.ink,
                }}
              >
                {sk}
              </span>
            ))}
          </div>
        </SlideFrame>
      ) : s.t === 'projects' ? (
        <div style={{ display: 'flex', height: '100%' }}>
          <div style={{ flex: '1 1 48%', minWidth: 0, padding: '14mm 6mm 14mm 16mm' }}>
            <SlidePhoto src={s.items[0]?.image} p={p} label="Project image" style={{ borderRadius: '4mm' }} />
          </div>
          <div style={{ flex: '1 1 52%', minWidth: 0, padding: '14mm 16mm 14mm 8mm', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ fontFamily: MONO, fontSize: '2.7mm', letterSpacing: '0.2em', color: p.accentSafe, marginBottom: '4mm' }}>
              PROJECT {String((s.start || 0) + 1).padStart(2, '0')}
            </div>
            <div style={{ fontFamily: SERIF, fontSize: '11mm', lineHeight: 1.04, letterSpacing: '-0.015em' }}>
              {s.items[0]?.name || 'Untitled project'}
            </div>
            {(s.items[0]?.tech || []).length > 0 && (
              <div style={{ fontFamily: MONO, fontSize: '2.7mm', color: p.muted, marginTop: '4mm' }}>
                {s.items[0].tech.filter(Boolean).join('  ·  ')}
              </div>
            )}
            {s.items[0]?.description ? (
              <SlideText p={p} gap="5mm">{chunkText(s.items[0].description, 420).join(' ')}</SlideText>
            ) : null}
            {projectLinks(s.items[0]).length > 0 && (
              <div style={{ fontFamily: MONO, fontSize: '2.6mm', color: p.muted, marginTop: '5mm', overflowWrap: 'anywhere' }}>
                {projectLinks(s.items[0]).join('   ')}
              </div>
            )}
          </div>
        </div>
      ) : s.t === 'history' ? (
        <SlideFrame p={p} index={i} total={total} label="Experience">
          <SlideKicker p={p}>Experience & education</SlideKicker>
          <div style={{ display: 'flex', gap: '12mm' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {(data?.experience || []).filter((e) => e.role || e.company).slice(0, 4).map((e, k) => (
                <div key={k} style={{ marginBottom: '5mm' }}>
                  <div style={{ fontSize: '3.8mm', fontWeight: 600 }}>{e.role || '—'}</div>
                  <div style={{ fontSize: '3mm', color: p.muted, marginTop: '0.8mm' }}>
                    {[e.company, periodLabel(e)].filter(Boolean).join('  ·  ')}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              {(data?.education || []).filter((e) => e.school).slice(0, 4).map((e, k) => (
                <div key={k} style={{ marginBottom: '5mm' }}>
                  <div style={{ fontSize: '3.8mm', fontWeight: 600 }}>{e.degree || e.school}</div>
                  <div style={{ fontSize: '3mm', color: p.muted, marginTop: '0.8mm' }}>
                    {[e.degree ? e.school : '', periodLabel(e)].filter(Boolean).join('  ·  ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SlideFrame>
      ) : s.t === 'quote' ? (
        <SlideFrame p={p} index={i} total={total} label="Reference">
          <SlideKicker p={p}>Kind words</SlideKicker>
          <SlideText p={p} size="5.4mm" gap="0">
            {chunkText(s.item?.quote, 380).join(' ')}
          </SlideText>
          {s.item?.author ? (
            <div style={{ fontSize: '3.2mm', color: p.muted, marginTop: '6mm' }}>— {s.item.author}</div>
          ) : null}
        </SlideFrame>
      ) : (
        <SlideFrame p={p} index={i} total={total} label="Contact">
          <SlideKicker p={p}>Get in touch</SlideKicker>
          <SlideTitle p={p} size="16mm">{data?.name || 'Thank you'}</SlideTitle>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4mm 12mm', marginTop: '8mm' }}>
            {contactRows(data).map((r) => (
              <div key={r.label}>
                <div style={{ fontFamily: MONO, fontSize: '2.5mm', letterSpacing: '0.14em', color: p.muted }}>
                  {r.label.toUpperCase()}
                </div>
                <div style={{ fontSize: '3.4mm', color: p.ink, marginTop: '1mm', overflowWrap: 'anywhere' }}>{r.value}</div>
              </div>
            ))}
          </div>
          {qr ? (
            <img src={qr} alt="" style={{ position: 'absolute', insetInlineEnd: '16mm', bottom: '14mm', width: '22mm', height: '22mm', background: '#FFFFFF', padding: '1.5mm' }} />
          ) : null}
        </SlideFrame>
      )}
    </Sheet>
  ))
}

/* ── slide design 2: Gallery (light, two up) ────── */

function GalleryDeck({ slides, data, p, dir, qr }) {
  const total = slides.length
  return slides.map((s, i) => {
    if (s.t === 'title') {
      return (
        <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={false}>
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '18mm', textAlign: 'center' }}>
            {data?.photo ? (
              <img src={data.photo} alt="" style={{ width: '30mm', height: '30mm', borderRadius: '50%', objectFit: 'cover', marginBottom: '8mm' }} />
            ) : (
              <div
                style={{
                  width: '30mm',
                  height: '30mm',
                  borderRadius: '50%',
                  background: p.cardStrong,
                  color: p.muted,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '3mm',
                  marginBottom: '8mm',
                }}
              >
                {initialsOf(data?.name)}
              </div>
            )}
            <div style={{ fontFamily: SERIF, fontSize: '19mm', lineHeight: 1, letterSpacing: '-0.02em' }}>
              {data?.name || 'Your name'}
            </div>
            <div style={{ width: '24mm', height: '0.5mm', background: p.accentSafe, margin: '7mm 0' }} />
            <div style={{ fontSize: '3.6mm', letterSpacing: '0.16em', textTransform: 'uppercase', color: p.muted }}>
              {[data?.title, data?.specialty].filter(Boolean).join('  ·  ')}
            </div>
          </div>
        </Sheet>
      )
    }
    if (s.t === 'projects') {
      return (
        <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={i === total - 1}>
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '14mm 16mm' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '5mm' }}>
              <span style={{ fontFamily: SERIF, fontSize: '8mm' }}>Selected work</span>
              <span style={{ fontFamily: MONO, fontSize: '2.6mm', color: p.muted }}>
                {String(index0(s.start)).padStart(2, '0')} — {String(Number(s.start || 0) + s.items.length).padStart(2, '0')}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8mm', flex: 1, minHeight: 0 }}>
              {s.items.map((pr, k) => (
                <div key={k} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ height: '62mm', marginBottom: '4mm' }}>
                    <SlidePhoto src={pr.image} p={p} label="Image" />
                  </div>
                  <div style={{ fontSize: '4.4mm', fontWeight: 600, lineHeight: 1.2 }}>{pr.name || 'Untitled project'}</div>
                  {(pr.tech || []).filter(Boolean).length > 0 && (
                    <div style={{ fontFamily: MONO, fontSize: '2.4mm', color: p.muted, marginTop: '1.6mm' }}>
                      {pr.tech.filter(Boolean).join('  ·  ')}
                    </div>
                  )}
                  {pr.description ? (
                    <div style={{ fontSize: '2.9mm', lineHeight: 1.5, color: p.body, marginTop: '2mm' }}>
                      {chunkText(pr.description, 160).join(' ')}
                    </div>
                  ) : null}
                </div>
              ))}
              {s.items.length === 1 && <div style={{ flex: 1, minWidth: 0 }} />}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4mm' }}>
              <span style={{ fontFamily: MONO, fontSize: '2.6mm', color: p.muted }}>
                {String(i + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
            </div>
          </div>
        </Sheet>
      )
    }
    if (s.t === 'about') {
      return (
        <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={i === total - 1}>
          <div style={{ height: '100%', display: 'flex', gap: '14mm', padding: '18mm', alignItems: 'center' }}>
            <div style={{ flex: '1 1 58%', minWidth: 0 }}>
              <SlideKicker p={p}>About</SlideKicker>
              <div style={{ fontFamily: SERIF, fontSize: '9mm', lineHeight: 1.25, letterSpacing: '-0.01em' }}>
                {chunkText(data?.bio, 520)[0] || 'No summary yet.'}
              </div>
            </div>
            <div style={{ flex: '1 1 42%', minWidth: 0 }}>
              {(data?.skills || []).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2.4mm' }}>
                  {data.skills.slice(0, 12).map((sk) => (
                    <span key={sk} style={{ fontSize: '3mm', padding: '1.6mm 3mm', borderRadius: '6mm', background: p.card, color: p.body }}>
                      {sk}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Sheet>
      )
    }
    if (s.t === 'skills') return null
    return (
      <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={i === total - 1}>
        <SlideFrame p={p} index={i} total={total} label="Contact">
          <SlideKicker p={p}>Get in touch</SlideKicker>
          <SlideTitle p={p} size="13mm">{data?.name || 'Thank you'}</SlideTitle>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3mm 12mm', marginTop: '7mm' }}>
            {contactRows(data).map((r) => (
              <div key={r.label} style={{ fontSize: '3.2mm', color: p.body, overflowWrap: 'anywhere' }}>
                {r.value}
              </div>
            ))}
          </div>
          {qr ? (
            <img src={qr} alt="" style={{ position: 'absolute', insetInlineEnd: '16mm', bottom: '16mm', width: '20mm', height: '20mm', background: '#FFFFFF', padding: '1.4mm' }} />
          ) : null}
        </SlideFrame>
      </Sheet>
    )
  }).filter(Boolean)
}

function index0(start) {
  return Number(start || 0) + 1
}

/* ── slide design 3: Grid (bold panels, four up) ── */

function GridDeck({ slides, data, p, dir, qr }) {
  const total = slides.length
  return slides.map((s, i) => {
    if (s.t === 'title') {
      return (
        <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={false}>
          <div style={{ display: 'flex', height: '100%' }}>
            <div style={{ flex: '1 1 62%', minWidth: 0, padding: '20mm', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div style={{ fontFamily: MONO, fontSize: '2.8mm', letterSpacing: '0.24em', color: p.muted, marginBottom: '6mm' }}>
                {String(data?.specialty || 'PORTFOLIO').toUpperCase()}
              </div>
              <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: '17mm', lineHeight: 0.98, letterSpacing: '-0.035em' }}>
                {data?.name || 'Your name'}
              </div>
              <div style={{ fontSize: '4mm', color: p.body, marginTop: '6mm' }}>
                {[data?.title, data?.location].filter(Boolean).join('  ·  ')}
              </div>
            </div>
            <div style={{ flex: '1 1 38%', minWidth: 0, background: p.accent, padding: '12mm', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              {data?.photo ? (
                <img src={data.photo} alt="" style={{ width: '100%', height: '78%', objectFit: 'cover', display: 'block' }} />
              ) : (
                <div
                  style={{
                    width: '100%',
                    height: '78%',
                    background: rgba(p.onDark ? '#000000' : '#FFFFFF', 0.16),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: SANS,
                    fontWeight: 700,
                    fontSize: '16mm',
                    color: p.accentSafe,
                  }}
                >
                  {initialsOf(data?.name)}
                </div>
              )}
            </div>
          </div>
        </Sheet>
      )
    }
    if (s.t === 'projects') {
      return (
        <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={i === total - 1}>
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '14mm 16mm' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4mm' }}>
              <span style={{ fontWeight: 700, fontSize: '7mm', letterSpacing: '-0.02em' }}>Work</span>
              <span style={{ fontFamily: MONO, fontSize: '2.6mm', color: p.muted }}>
                {String(i + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6mm', flex: 1, minHeight: 0 }}>
              {s.items.map((pr, k) => (
                <div key={k} style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                  <div style={{ flex: 1, minHeight: 0, marginBottom: '2.5mm' }}>
                    <SlidePhoto src={pr.image} p={p} label="Image" style={{ borderRadius: '2mm' }} />
                  </div>
                  <div style={{ display: 'flex', gap: '3mm', alignItems: 'baseline' }}>
                    <span style={{ fontFamily: MONO, fontSize: '2.5mm', color: p.muted }}>
                      {String(Number(s.start || 0) + k + 1).padStart(2, '0')}
                    </span>
                    <span style={{ fontSize: '3.8mm', fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>
                      {pr.name || 'Untitled project'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Sheet>
      )
    }
    if (s.t === 'about') {
      return (
        <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={i === total - 1}>
          <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10mm', padding: '18mm 20mm' }}>
            <div style={{ minWidth: 0 }}>
              <SlideKicker p={p}>About</SlideKicker>
              <div style={{ fontSize: '3.6mm', lineHeight: 1.62, color: p.body, overflowWrap: 'anywhere' }}>
                {chunkText(data?.bio, 520)[0] || 'No summary yet.'}
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              {(data?.experience || []).filter((e) => e.role || e.company).slice(0, 3).map((e, k) => (
                <div key={k} style={{ marginBottom: '4mm' }}>
                  <div style={{ fontSize: '3.4mm', fontWeight: 600 }}>{e.role || '—'}</div>
                  <div style={{ fontSize: '2.8mm', color: p.muted, marginTop: '0.6mm' }}>
                    {[e.company, periodLabel(e)].filter(Boolean).join('  ·  ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Sheet>
      )
    }
    if (s.t === 'skills') return null
    return (
      <Sheet key={i} w={SLIDE_W} h={SLIDE_H} bg={p.bg} ink={p.ink} dir={dir} last={i === total - 1}>
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '20mm' }}>
          <SlideKicker p={p}>Get in touch</SlideKicker>
          <div style={{ fontWeight: 700, fontSize: '13mm', letterSpacing: '-0.03em', lineHeight: 1.02 }}>
            {data?.name || 'Thank you'}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3mm 10mm', marginTop: '7mm' }}>
            {contactRows(data).map((r) => (
              <div key={r.label} style={{ fontSize: '3.2mm', color: p.body, overflowWrap: 'anywhere' }}>{r.value}</div>
            ))}
          </div>
          {qr ? (
            <img src={qr} alt="" style={{ position: 'absolute', insetInlineEnd: '20mm', bottom: '18mm', width: '20mm', height: '20mm', background: '#FFFFFF', padding: '1.4mm' }} />
          ) : null}
        </div>
      </Sheet>
    )
  })
}

/* ── public renderer ────────────────────────────── */

/**
 * All sheets for one template. `limit` renders only the first N pages, which is
 * what a thumbnail needs. Used for BOTH the on-screen preview and the export,
 * so the downloaded file is the thing that was approved.
 */
export function PdfSheets({ templateId, data, colors, logo, limit, qr }) {
  const tpl = pdfTemplate(templateId)
  const pages = pagesOf(tpl.id, data)
  const shown = limit ? pages.slice(0, limit) : pages
  const dir = dirOf(data)
  if (tpl.kind === 'slide') {
    const p = slidePalette(colors)
    const props = { slides: shown, data, p, dir, qr }
    if (tpl.id === 'gallery') return <GalleryDeck {...props} />
    if (tpl.id === 'grid') return <GridDeck {...props} />
    return <StageDeck {...props} />
  }
  const p = docPalette(colors)
  if (tpl.id === 'editorial') {
    return <DocEditorial pages={shown} data={data} p={p} dir={dir} logo={logo} qr={qr} />
  }
  if (tpl.id === 'compact') return <DocCompact pages={shown} data={data} p={p} dir={dir} logo={logo} qr={qr} />
  return <DocColumn pages={shown} data={data} p={p} dir={dir} logo={logo} qr={qr} />
}

export { DOC_W, DOC_H, SLIDE_W, SLIDE_H }
