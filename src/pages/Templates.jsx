import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight, Eye, FileText, Globe, Info, LayoutGrid, Maximize2, Monitor, Smartphone,
  Sparkles, Star, X,
} from 'lucide-react'
import PortfolioPreview, { PreviewFrame } from '../components/PortfolioPreview'
import PremiumPortfolio from '../components/premium/PremiumPortfolio'
import { PdfPreviewModal, PdfTemplateCard } from '../components/pdf/PdfPreview'
import { Button, Modal, SectionHead } from '../components/ui'
import {
  KIND_LABEL, KIND_NOTE, KIND_OPTIONS, PDF_NOTE, PALETTES, STYLE_OPTIONS, TEMPLATES,
} from '../data/templates'
import {
  DEFAULT_PDF_TEMPLATE, PDF_KINDS, PDF_SAMPLE, PDF_TEMPLATES, pdfTemplate,
} from '../data/pdfTemplates'
import { useRequireAuth } from '../hooks/useRequireAuth'

const PDF_FALLBACK_COLORS = PALETTES[0]

export default function Templates() {
  const navigate = useNavigate()
  const requireAuth = useRequireAuth()
  const [type, setType] = useState('all')
  const [style, setStyle] = useState('all')
  const [peek, setPeek] = useState(null)
  const [pdfPeek, setPdfPeek] = useState(null)
  const [full, setFull] = useState(false)
  const [device, setDevice] = useState('desktop')
  const [noteOpen, setNoteOpen] = useState(false)

  const total = TEMPLATES.length + PDF_TEMPLATES.length

  // Only categories that actually hold a template are offered — a filter can
  // never lead to an empty shelf.
  const typeOptions = useMemo(
    () =>
      KIND_OPTIONS.map((o) => ({
        ...o,
        count:
          o.id === 'pdf'
            ? PDF_TEMPLATES.length
            : TEMPLATES.filter((t) => t.kind === o.id).length,
      })).filter((o) => o.count > 0),
    [],
  )

  // Style applies to both families, so the counts follow whatever type is
  // selected — no chip can advertise templates the current shelf cannot show.
  const styleOptions = useMemo(() => {
    const pool =
      type === 'pdf'
        ? PDF_TEMPLATES
        : type === 'all'
          ? [...TEMPLATES, ...PDF_TEMPLATES]
          : TEMPLATES.filter((t) => t.kind === type)
    return STYLE_OPTIONS.map((s) => ({
      ...s,
      count: pool.filter((t) => t.style === s.id).length,
    })).filter((s) => s.count > 0 || s.id === style)
  }, [type, style])

  const webList = useMemo(
    () =>
      type === 'pdf'
        ? []
        : TEMPLATES.filter(
            (t) => (type === 'all' || t.kind === type) && (style === 'all' || t.style === style),
          ),
    [type, style],
  )

  const pdfList = useMemo(
    () =>
      type === 'all' || type === 'pdf'
        ? PDF_TEMPLATES.filter((t) => style === 'all' || t.style === style)
        : [],
    [type, style],
  )

  const shownCount = webList.length + pdfList.length
  const filtered = type !== 'all' || style !== 'all'

  function clearFilters() {
    setType('all')
    setStyle('all')
  }

  function openPeek(t) {
    setPeek(t)
    setDevice('desktop')
    setFull(false)
  }

  // Using a template creates a portfolio, so it needs an account — the chosen
  // template rides along to the account screen and opens after signing in.
  function startFromTemplate(t) {
    const destination = `/build?template=${t.id}`
    if (requireAuth(destination)) navigate(destination)
  }

  // A PDF template is a design for the downloaded file, so choosing it opens a
  // draft already set to PDF output with that layout applied.
  function startFromPdfTemplate(id) {
    const destination = `/build?pdf=${id}`
    if (requireAuth(destination)) navigate(destination)
  }

  const pdfPeekTemplate = pdfPeek ? pdfTemplate(pdfPeek) : null
  const pdfPeekColors = pdfPeekTemplate?.previewColors || PDF_FALLBACK_COLORS

  return (
    <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
      <SectionHead
        eyebrow={`${total} templates`}
        title="Start from a look that already works"
        body="Website templates, Live Sites, and PDF designs — every one is a design only. It loads into the builder with your own name, projects and links untouched. The same templates, under the same names, are what you choose inside the builder."
      />

      <div className="flex flex-col gap-2.5 mb-6">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-[11px] font-bold uppercase tracking-wider muted shrink-0 mr-1">Type</span>
          <FilterChip active={type === 'all'} onClick={() => setType('all')} label="All" count={total} />
          {typeOptions.map((o) => (
            <FilterChip
              key={o.id}
              active={type === o.id}
              onClick={() => setType(type === o.id ? 'all' : o.id)}
              label={o.label}
              count={o.count}
            />
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-[11px] font-bold uppercase tracking-wider muted shrink-0 mr-1">Style</span>
          <FilterChip active={style === 'all'} onClick={() => setStyle('all')} label="All" />
          {styleOptions.map((s) => (
            <FilterChip
              key={s.id}
              active={style === s.id}
              onClick={() => setStyle(style === s.id ? 'all' : s.id)}
              label={s.label}
              count={s.count}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[11.5px] muted">
            Showing {shownCount} of {total}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setNoteOpen((v) => !v)}
              aria-expanded={noteOpen}
              className="chip !text-[11px] !py-1 transition hover:opacity-80"
              title="What do the type filters mean?"
            >
              <Info size={12} /> What do the types mean?
            </button>
            {filtered && (
              <button onClick={clearFilters} className="chip !text-[11px] !py-1 transition hover:opacity-80">
                <X size={12} /> Clear filters
              </button>
            )}
          </div>
        </div>

        {noteOpen && (
          <div
            className="rounded-xl p-3 text-[11.5px] leading-relaxed animate-rise space-y-2"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--line)', color: 'var(--muted)' }}
          >
            <p>{KIND_NOTE}</p>
            <p>{PDF_NOTE}</p>
            <p>
              Document PDF and Slide PDF are the two PDF families: portrait pages as long as your content needs, and
              landscape slides with one section per page. Both are static — nothing in a PDF moves.
            </p>
          </div>
        )}
      </div>

      {shownCount === 0 ? (
        <div className="card p-10 text-center">
          <LayoutGrid className="mx-auto mb-3 muted" />
          <p className="font-semibold mb-1">No template matches that combination</p>
          <p className="text-[13px] muted mb-4">Clear the filters to see all {total} templates.</p>
          <Button variant="soft" onClick={clearFilters}>Clear filters</Button>
        </div>
      ) : (
        <>
          {webList.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {webList.map((t, i) => (
                <article
                  key={t.id}
                  className="card overflow-hidden flex flex-col animate-rise"
                  style={{ animationDelay: `${Math.min(i, 6) * 50}ms` }}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openPeek(t)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        openPeek(t)
                      }
                    }}
                    className="relative group text-left cursor-pointer"
                    aria-label={`Preview ${t.name}`}
                  >
                    <PreviewFrame style={{ height: 230 }}>
                      <PortfolioPreview data={t.data} layout={t.layout} colors={t.colors} />
                    </PreviewFrame>
                    {t.premium && (
                      <span
                        className="absolute top-2.5 left-2.5 chip !text-[10px] !py-0.5 !font-bold !border-transparent"
                        style={{ background: t.colors.accent, color: '#101014' }}
                        title="A premium, immersive website with section navigation and rich animation"
                      >
                        <Sparkles size={10} /> Live Site
                      </span>
                    )}
                    {t.featured && (
                      <span
                        className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm"
                        style={{ background: '#FACC15', color: '#1a1400' }}
                      >
                        <Star size={10} fill="currentColor" /> Featured
                      </span>
                    )}
                    <span
                      className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition"
                      style={{ background: 'rgba(0,0,0,.35)' }}
                    >
                      <span className="chip !bg-white !text-black">
                        <Eye size={13} /> {t.premium ? 'Preview Live Site' : 'Full preview'}
                      </span>
                    </span>
                  </div>

                  <div className="p-4 flex flex-col flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h3 className="font-semibold text-[15px] truncate">{t.name}</h3>
                      <span className="chip !text-[10px] capitalize shrink-0">{styleLabel(t.style)}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
                        title={
                          t.kind === 'live'
                            ? 'A real page with section navigation and rich animation'
                            : 'A classic design: written once, nothing moves'
                        }
                      >
                        {t.kind === 'live' ? <Sparkles size={10} /> : <Globe size={10} />}
                        {KIND_LABEL[t.kind]}
                      </span>
                    </div>

                    <p className="text-[12.5px] muted leading-relaxed flex-1">{t.blurb}</p>

                    {!!(t.bestFor || []).length && (
                      <p className="text-[10.5px] mt-2" style={{ color: 'var(--muted)' }}>
                        <span className="font-bold uppercase tracking-wider" style={{ opacity: 0.75 }}>Best for</span>{' '}
                        {t.bestFor.join(' · ')}
                      </p>
                    )}

                    <div className="flex items-center gap-1.5 flex-wrap mt-3">
                      {t.data.skills.slice(0, 3).map((s) => <span key={s} className="chip !text-[10.5px] !py-0.5">{s}</span>)}
                    </div>
                    <Button className="mt-3.5 w-full !min-h-[40px]" onClick={() => startFromTemplate(t)}>
                      Use This Template <ArrowRight size={15} />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {pdfList.length > 0 && (
            <section className={webList.length > 0 ? 'mt-10' : ''}>
              <div className="flex items-start gap-3 mb-4">
                <div
                  className="w-9 h-9 rounded-xl grid place-items-center shrink-0"
                  style={{ background: 'var(--surface-2)', color: 'rgb(var(--color-primary))' }}
                >
                  <FileText size={16} />
                </div>
                <div className="min-w-0">
                  <h2 className="font-semibold text-[15px]">
                    PDF templates <span className="font-normal muted">· {pdfList.length}</span>
                  </h2>
                  <p className="text-[12px] muted leading-relaxed mt-0.5 max-w-2xl">
                    The design of your downloaded file — not of your website. Portrait documents and landscape slides,
                    built to the millimetre and exported exactly as previewed. Choosing one opens a draft already set to
                    PDF output. Both families are static: nothing in them moves.
                  </p>
                </div>
              </div>

              {PDF_KINDS.map((kind) => {
                const group = pdfList.filter((t) => t.kind === kind.id)
                if (!group.length) return null
                return (
                  <div key={kind.id} className="mb-6">
                    <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider">{kind.cardLabel}</h3>
                      <span className="chip !text-[10px] !py-0">{group.length}</span>
                      <span className="text-[11px] muted">{kind.note}</span>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {group.map((t) => (
                        <PdfTemplateCard
                          key={t.id}
                          tpl={t}
                          data={PDF_SAMPLE}
                          colors={t.previewColors || PDF_FALLBACK_COLORS}
                          logo=""
                          qr={null}
                          ctaLabel="Use This Template"
                          showStyle
                          styleLabel={styleLabel(t.style)}
                          onSelect={() => startFromPdfTemplate(t.id)}
                          onPreview={setPdfPeek}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </section>
          )}
        </>
      )}

      <p className="text-[11.5px] muted mt-8 leading-relaxed max-w-2xl">
        Samples above are illustration only. Choosing a template brings its design into the builder — never its sample text,
        projects or skills. Every template works for any specialty; a &ldquo;Best for&rdquo; line is only a suggestion.
      </p>
      <Modal
        open={!!peek}
        onClose={() => {
          if (full) {
            setFull(false)
            return
          }
          setPeek(null)
        }}
        wide
        title={peek?.name}
        subtitle={peek ? `${styleLabel(peek.style)} · ${KIND_LABEL[peek.kind]}` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => { setPeek(null); setFull(false) }}>Close</Button>
            <Button onClick={() => startFromTemplate(peek)}>
              <Sparkles size={15} /> Use This Template
            </Button>
          </>
        }
      >
        {peek &&
          (peek.premium ? (
            <LivePreview
              template={peek}
              device={device}
              onDevice={setDevice}
              onFull={() => setFull(true)}
              height="min(58vh, 540px)"
            />
          ) : (
            <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid var(--line)' }}>
              <PreviewFrame style={{ height: 420 }}>
                <PortfolioPreview data={peek.data} layout={peek.layout} colors={peek.colors} />
              </PreviewFrame>
            </div>
          ))}

        {peek?.premium && (
          <p className="text-[11px] muted mt-3 leading-relaxed">
            A Live Site template: it publishes as a real, interactive website. Your PDF is a separate design, picked from
            the PDF templates in the builder — it will not look like this page.
          </p>
        )}
      </Modal>

      <PdfPreviewModal
        open={!!pdfPeek}
        templateId={pdfPeek || DEFAULT_PDF_TEMPLATE}
        data={PDF_SAMPLE}
        colors={pdfPeekColors}
        logo=""
        qr={null}
        onClose={() => setPdfPeek(null)}
        onUse={startFromPdfTemplate}
        useLabel="Use This PDF Template"
      />

      {full && peek && (
        <FullScreenPreview
          template={peek}
          device={device}
          onDevice={setDevice}
          onClose={() => setFull(false)}
          onUse={() => startFromTemplate(peek)}
        />
      )}
    </div>
  )
}

/* ── filters ──────────────────────────────────────── */

function FilterChip({ active, onClick, label, count }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="chip whitespace-nowrap transition"
      style={
        active
          ? { background: 'rgb(var(--color-primary))', color: 'var(--on-primary)', borderColor: 'transparent' }
          : undefined
      }
    >
      {label}
      {typeof count === 'number' && (
        <span className="text-[10px] font-bold" style={{ opacity: 0.55 }}>{count}</span>
      )}
    </button>
  )
}

function styleLabel(id) {
  return STYLE_OPTIONS.find((s) => s.id === id)?.label || id
}

/* ── live preview ─────────────────────────────────── */

/** A real, scrollable render of the template — desktop width or a phone frame. */
function LivePreview({ template, device, onDevice, onFull, height }) {
  const phone = device === 'phone'
  return (
    <div>
      <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
        <div className="inline-flex p-1 rounded-full" style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
          <DeviceButton active={!phone} onClick={() => onDevice('desktop')} icon={Monitor} label="Desktop" />
          <DeviceButton active={phone} onClick={() => onDevice('phone')} icon={Smartphone} label="Phone" />
        </div>
        {onFull && (
          <button onClick={onFull} className="chip !text-[11px] !py-1 transition hover:opacity-80">
            <Maximize2 size={12} /> Full screen
          </button>
        )}
      </div>

      <div
        className="rounded-xl overflow-hidden flex justify-center"
        style={{ border: '1px solid var(--line)', background: '#08080D', height, padding: phone ? 12 : 0 }}
      >
        <div
          className="h-full overflow-hidden"
          style={{
            width: phone ? 'min(390px, 100%)' : '100%',
            borderRadius: phone ? 20 : 0,
            boxShadow: phone ? '0 0 0 1px rgba(255,255,255,.10)' : undefined,
          }}
        >
          <div className="h-full overflow-y-auto overscroll-contain">
            <PremiumPortfolio
              layout={template.layout}
              data={template.data}
              colors={template.colors}
              fluid
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function DeviceButton({ active, onClick, icon: Icon, label }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition"
      style={{
        background: active ? 'var(--surface)' : 'transparent',
        color: active ? 'var(--ink)' : 'var(--muted)',
        boxShadow: active ? '0 1px 3px rgba(0,0,0,.14)' : 'none',
      }}
    >
      <Icon size={12} /> {label}
    </button>
  )
}

function FullScreenPreview({ template, device, onDevice, onClose, onUse }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const host = typeof document !== 'undefined' ? document.getElementById('app-shell') || document.body : null
  if (!host) return null

  return createPortal(
    <div className="fixed inset-0 z-[55] flex flex-col" style={{ background: '#08080D' }}>
      <div
        className="shrink-0 flex items-center gap-2 flex-wrap px-3 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top,0px))]"
        style={{ borderBottom: '1px solid rgba(255,255,255,.1)' }}
      >
        <span className="text-[13px] font-semibold text-white truncate min-w-0 flex-1">{template.name}</span>
        <div className="inline-flex p-1 rounded-full" style={{ background: 'rgba(255,255,255,.08)' }}>
          <button
            onClick={() => onDevice('desktop')}
            aria-pressed={device === 'desktop'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold"
            style={{ background: device === 'desktop' ? '#fff' : 'transparent', color: device === 'desktop' ? '#111' : 'rgba(255,255,255,.7)' }}
          >
            <Monitor size={12} /> Desktop
          </button>
          <button
            onClick={() => onDevice('phone')}
            aria-pressed={device === 'phone'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold"
            style={{ background: device === 'phone' ? '#fff' : 'transparent', color: device === 'phone' ? '#111' : 'rgba(255,255,255,.7)' }}
          >
            <Smartphone size={12} /> Phone
          </button>
        </div>
        <button onClick={onUse} className="hidden sm:inline-flex btn btn-accent !min-h-[34px] !py-1 text-[11.5px]">
          <Sparkles size={13} /> Use
        </button>
        <button
          onClick={onClose}
          aria-label="Close preview"
          className="w-9 h-9 shrink-0 grid place-items-center rounded-full text-white"
          style={{ background: 'rgba(255,255,255,.1)' }}
        >
          <X size={17} />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden flex justify-center p-0 md:p-3">
        <div
          className="h-full overflow-hidden"
          style={{
            width: device === 'phone' ? 'min(390px, 100%)' : '100%',
            borderRadius: device === 'phone' ? 20 : 0,
            boxShadow: device === 'phone' ? '0 0 0 1px rgba(255,255,255,.12)' : undefined,
          }}
        >
          <div className="h-full overflow-y-auto overscroll-contain">
            <PremiumPortfolio layout={template.layout} data={template.data} colors={template.colors} fluid />
          </div>
        </div>
      </div>
    </div>,
    host,
  )
}
