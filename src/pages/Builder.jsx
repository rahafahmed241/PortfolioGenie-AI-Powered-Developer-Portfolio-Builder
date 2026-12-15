import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { QRCodeCanvas } from 'qrcode.react'
import {
  ArrowLeft, ArrowRight, Bot, Check, CheckCircle2, ExternalLink, FileDown, Globe, Laptop,
  LayoutTemplate, Moon, Palette, Pencil, QrCode, Redo2, Rocket, Smartphone, Sparkles, Undo2, Upload,
} from 'lucide-react'
import PortfolioPreview, { PreviewFrame } from '../components/PortfolioPreview'
import { isPremium } from '../components/premium/PremiumPortfolio'
import { Button, Field, Modal, Segmented, Spinner, useToast } from '../components/ui'
import ContentStep from '../components/builder/ContentStep'
import BrandingStep from '../components/builder/BrandingStep'
import AssistantPanel from '../components/builder/AssistantPanel'
import { PENDING_FIX_KEY, applyChanges } from '../lib/reviewFixes'
import QRPanel, { publicUrlFor } from '../components/QRPanel'
import { PdfSheets } from '../components/pdf/sheets'
import { PdfTemplateGallery, PdfImagesCard, PDF_SAMPLE } from '../components/pdf/PdfGallery'
import { PdfPreviewModal } from '../components/pdf/PdfPreview'
import { DEFAULT_PDF_TEMPLATE, PDF_TEMPLATES, pdfTemplate, sheetSpec } from '../data/pdfTemplates'
import {
  KIND_LABEL, LAYOUTS, PALETTES, SHELF_NOTE, TEMPLATES, alignWebTypeToLayout, hasContent,
  layoutOnShelf, makeSlug, newPortfolioDraft, shelfFor, templateToDraft,
  templatesForShelf, webTypeForTemplate,
} from '../data/templates'
import { fieldId, normalizeDates, validateColors, validateContent } from '../data/validation'
import { auth } from '../lib/auth'
import { db } from '../lib/db'
import { docs } from '../lib/docs'
import { download } from '../lib/download'
import { storage } from '../lib/storage'
import { useTheme } from '../hooks/useTheme'
import { rememberDestination, signInPath } from '../hooks/intent'

const STEPS = [
  { key: 'output', label: 'Output' },
  { key: 'layout', label: 'Template' },
  { key: 'colors', label: 'Colours' },
  { key: 'content', label: 'Content' },
  { key: 'branding', label: 'Branding' },
  { key: 'publish', label: 'Publish' },
]

const DRAFT_KEY = 'pg:draft'

function rowFromDraft(d) {
  return {
    slug: d.slug || null,
    output: d.output,
    webType: d.webType,
    layout: d.layout,
    pdfTemplate: d.pdfTemplate || DEFAULT_PDF_TEMPLATE,
    colors: d.colors,
    logo: d.logo,
    data: d.data,
    listed: !!d.listed,
    published: !!d.published,
    revised: d.revised || {},
  }
}

function draftFromRow(row) {
  const base = newPortfolioDraft()
  return {
    ...base,
    ...row,
    id: row.id,
    colors: { ...base.colors, ...(row.colors || {}) },
    data: normalizeDates({ ...base.data, ...(row.data || {}), links: { ...base.data.links, ...(row.data?.links || {}) } }),
    revised: row.revised || {},
  }
}

/** The words and look of a draft, as a brand-new portfolio: no row, link or publish state. */
function asNewPortfolio(d) {
  return { ...d, id: undefined, slug: null, published: false, listed: false }
}

export default function Builder() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { theme, toggle } = useTheme()

  const [state, setState] = useState({ draft: newPortfolioDraft(), past: [], future: [] })
  const draft = state.draft
  const draftRef = useRef(draft)
  const [step, setStep] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState(null)
  const [publishing, setPublishing] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [signedIn, setSignedIn] = useState(() => auth.isAuthenticated())
  const [confirmOffline, setConfirmOffline] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [pdfPreview, setPdfPreview] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const pdfQrRef = useRef(null)
  const pdfSheetRef = useRef(null)

  useEffect(() => { draftRef.current = draft }, [draft])
  useEffect(() => auth.onAuthChange((u) => setSignedIn(!!u)), [])

  // The QR printed in the PDF is a real picture of the live link, lifted from the
  // canvas once it has painted. Before that, or when nothing is hosted yet, the
  // sheets simply leave the corner empty.
  useEffect(() => {
    if (!draft.slug) {
      setQrDataUrl('')
      return undefined
    }
    let alive = true
    let tries = 0
    const tick = () => {
      if (!alive || tries > 12) return
      tries += 1
      const canvas = pdfQrRef.current
      if (canvas) {
        try {
          setQrDataUrl(canvas.toDataURL('image/png'))
          return
        } catch {
          /* not painted yet */
        }
      }
      setTimeout(tick, 120)
    }
    tick()
    return () => { alive = false }
  }, [draft.slug, draft.colors.primary])

  /* ── load ──────────────────────────────────────── */
  useEffect(() => {
    let alive = true
    async function load() {
      try {
        if (id) {
          const row = await db.get('portfolios', id).catch(() => null)
          if (row && alive) {
            const loadedDraft = alignWebTypeToLayout(draftFromRow(row))
            // Back from Review → "Fix it for me": apply the edits the person ticked.
            // The untouched version stays one Undo away.
            let pending = null
            if (params.get('fix')) {
              try { pending = JSON.parse(localStorage.getItem(PENDING_FIX_KEY) || 'null') } catch { pending = null }
              localStorage.removeItem(PENDING_FIX_KEY)
            }
            const design = pending?.design || {}
            const designCount = (design.layout ? 1 : 0) + (design.colors ? 1 : 0)
            if (pending && pending.portfolioId === id && (pending.changes?.length || designCount)) {
              let fixed = { ...loadedDraft, data: applyChanges(loadedDraft.data, pending.changes || []) }
              if (design.layout) fixed.layout = design.layout
              if (design.colors) fixed.colors = { ...fixed.colors, ...design.colors }
              fixed = alignWebTypeToLayout(fixed)
              setState({ draft: fixed, past: [loadedDraft], future: [] })
              setStep(pending.changes?.length ? 3 : designCount && design.layout ? 1 : 2)
              const n = (pending.changes?.length || 0) + designCount
              toast(`${n} improvement${n === 1 ? '' : 's'} applied — Undo puts ${n === 1 ? 'it' : 'them'} back. Your live site changes when you publish.`, 'success')
            } else {
              setState({ draft: loadedDraft, past: [], future: [] })
            }
            setLoaded(true)
            return
          }
        }
        const tpl = params.get('template')
        const pdfId = params.get('pdf')
        const pdfFound = pdfId ? PDF_TEMPLATES.find((t) => t.id === pdfId) : null
        if (tpl) {
          const found = TEMPLATES.find((t) => t.id === tpl)
          if (found) {
            // A template is a look, never content. Someone who already has
            // writing in a draft keeps every word and only gains the design;
            // the sample shown on the Templates page is preview-only.
            let existing = null
            try {
              const raw = localStorage.getItem(DRAFT_KEY)
              if (raw) {
                const parsed = JSON.parse(raw)
                if (parsed?.data && hasContent(parsed.data)) existing = asNewPortfolio(draftFromRow(parsed))
              }
            } catch {
              existing = null
            }
            if (existing) {
              setState({
                draft: {
                  ...existing,
                  layout: found.layout,
                  colors: { ...found.colors },
                  webType: webTypeForTemplate(found),
                },
                past: [],
                future: [],
              })
            } else {
              const td = templateToDraft(found)
              setState({
                draft: { ...td, webType: webTypeForTemplate(found), data: normalizeDates(td.data) },
                past: [],
                future: [],
              })
            }
          }
        } else if (pdfFound) {
          // A PDF template picked on the Templates page. It is a design for the
          // downloaded file, so the draft opens set to PDF output — and anyone
          // who already has writing keeps every word.
          let existingPdf = null
          try {
            const raw = localStorage.getItem(DRAFT_KEY)
            if (raw) {
              const parsed = JSON.parse(raw)
              if (parsed?.data && hasContent(parsed.data)) existingPdf = asNewPortfolio(draftFromRow(parsed))
            }
          } catch {
            existingPdf = null
          }
          const blank = newPortfolioDraft()
          const seedDraft = existingPdf || { ...blank, data: normalizeDates(blank.data) }
          const keepOutput = existingPdf && existingPdf.output !== 'pdf' ? 'both' : 'pdf'
          setState({
            draft: { ...seedDraft, output: keepOutput, pdfTemplate: pdfFound.id },
            past: [],
            future: [],
          })
          setStep(1)
        } else {
          const raw = localStorage.getItem(DRAFT_KEY)
          if (raw) {
            const parsed = JSON.parse(raw)
            // A draft already saved to the account lives in the dashboard; "new" starts blank.
            // Only unsaved work in this browser is picked up again.
            if (parsed?.data && !parsed.id) setState({ draft: alignWebTypeToLayout(draftFromRow(parsed)), past: [], future: [] })
          }
        }
        if (params.get('fix')) {
          const fixRaw = localStorage.getItem('pg:fixit')
          if (fixRaw) {
            const fix = JSON.parse(fixRaw)
            setState((s) => ({
              ...s,
              draft: { ...s.draft, data: { ...s.draft.data, ...fix.data }, revised: { ...s.draft.revised, bio: true } },
            }))
            setStep(3)
            localStorage.removeItem('pg:fixit')
            toast('Portfolio review improvements loaded into your draft', 'success')
          }
        }
      } catch {
        /* fall back to a blank draft */
      } finally {
        if (alive) setLoaded(true)
      }
    }
    load()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  /* ── mutations with undo/redo ──────────────────── */
  const update = useCallback((mutator, track = true) => {
    setState((s) => {
      const next = mutator(structuredClone(s.draft))
      return {
        draft: next,
        past: track ? [...s.past.slice(-40), s.draft] : s.past,
        future: track ? [] : s.future,
      }
    })
  }, [])

  const undo = () => setState((s) => (s.past.length ? { draft: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.draft, ...s.future].slice(0, 40) } : s))
  const redo = () => setState((s) => (s.future.length ? { draft: s.future[0], past: [...s.past, s.draft], future: s.future.slice(1) } : s))

  /* ── autosave ──────────────────────────────────── */
  const save = useCallback(async ({ silent = true } = {}) => {
    if (!auth.isAuthenticated()) return null
    const d = draftRef.current
    if (!d.id && !d.data.name.trim()) return null
    setSaving(true)
    try {
      if (d.id) {
        await db.update('portfolios', d.id, rowFromDraft(d))
        setSavedAt(new Date())
        return d.id
      }
      const row = await db.insert('portfolios', rowFromDraft(d))
      update((x) => { x.id = row.id; return x }, false)
      setSavedAt(new Date())
      return row.id
    } catch (e) {
      if (!silent) toast('Could not save — check your connection.', 'error')
      return null
    } finally {
      setSaving(false)
    }
  }, [update, toast])

  useEffect(() => {
    if (!loaded) return
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)) } catch {}
    if (!signedIn) return
    const t = setTimeout(() => { save({ silent: true }) }, 1400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, loaded, signedIn])

  /* ── assistant actions ─────────────────────────── */
  const applyActions = useCallback((actions) => {
    let count = 0
    update((d) => {
      for (const a of actions) {
        if (a.type === 'colors') {
          for (const k of ['primary', 'accent', 'bg']) {
            if (typeof a[k] === 'string' && /^#[0-9a-f]{6}$/i.test(a[k])) { d.colors[k] = a[k]; count++ }
          }
        } else if (a.type === 'layout' && LAYOUTS.some((l) => l.id === a.layout)) {
          d.layout = a.layout; count++
        } else if (a.type === 'headline' && a.text) {
          d.data.title = a.text; count++
        } else if (a.type === 'bio' && a.text) {
          d.data.bio = a.text; count++
        } else if (a.type === 'addTestimonial' && a.quote) {
          d.data.testimonials = [...(d.data.testimonials || []), { quote: a.quote, author: a.author || 'Colleague' }]
          count++
        } else if (a.type === 'removeTestimonials') {
          d.data.testimonials = []; count++
        }
      }
      return d
    })
    return count
  }, [update])

  /* ── validation: every field, every step ───────── */
  const content = useMemo(() => validateContent(draft.data), [draft.data])
  const dataChecks = content.checks

  const stepDone = useMemo(() => {
    const coloursOk = !validateColors(draft.colors)
    return [
      ['web', 'pdf', 'both'].includes(draft.output)
        && (draft.output === 'pdf' || ['static', 'dynamic'].includes(draft.webType)),
      LAYOUTS.some((l) => l.id === draft.layout),
      coloursOk,
      content.ok,
      true,
    ]
  }, [draft.output, draft.webType, draft.layout, draft.colors, content])

  const firstBadStep = stepDone.findIndex((ok) => !ok)
  const maxStep = firstBadStep === -1 ? STEPS.length - 1 : firstBadStep
  const ready = content.ok && firstBadStep === -1

  const scrollToField = useCallback((key) => {
    if (!key) return
    setTimeout(() => {
      const el = document.getElementById(fieldId(key))
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 90)
  }, [])

  /** Moves to a step, or explains why that step is not open yet. */
  const goToStep = useCallback((target) => {
    if (target <= step || target <= maxStep) {
      setStep(target)
      return
    }
    const blocked = firstBadStep === -1 ? step : firstBadStep
    setStep(blocked)
    setShowErrors(true)
    if (blocked === 3 && content.first) {
      toast(content.errors[content.first], 'error')
      scrollToField(content.first)
    } else {
      toast(`Finish ${STEPS[blocked].label} first.`, 'error')
    }
  }, [step, maxStep, firstBadStep, content, toast, scrollToField])

  /** Next only advances when everything in the current step is valid. */
  function goNext() {    if (!stepDone[step]) {
      setShowErrors(true)
      if (step === 3 && content.first) {
        toast(content.errors[content.first], 'error')
        scrollToField(content.first)
      } else if (step === 2) {
        toast('Those colours need a valid 6-digit hex value.', 'error')
      } else {
        toast('Finish this step first.', 'error')
      }
      return
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1))
  }

  // A step stays open only while the ones before it are complete. This covers
  // content that changes behind the builder's back — the assistant panel, an undo.
  useEffect(() => {
    if (!loaded) return
    if (step > maxStep) {
      setStep(maxStep)
      if (maxStep === 3) toast('Some fields need attention before you can go further.', 'error')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, maxStep, loaded])

  async function ensureAuth() {
    if (auth.isAuthenticated()) return true
    // Go to PortfolioGenie's account screen rather than straight into the platform
    // window: it sets out the three ways in, and it brings the person back here
    // with this draft still on screen.
    const here = id ? `/build/${id}` : '/build'
    rememberDestination(here)
    navigate(signInPath(here))
    return false
  }

  async function publish() {
    if (!(await ensureAuth())) {
      toast('Sign in to publish — it keeps the page yours.', 'error')
      return
    }
    if (!ready) {
      setShowErrors(true)
      setStep(3)
      if (content.first) {
        toast(content.errors[content.first], 'error')
        scrollToField(content.first)
      } else {
        toast('Finish the checked items first — empty portfolios do not score well.', 'error')
      }
      return
    }
    setPublishing(true)
    try {
      let rowId = draftRef.current.id
      if (!rowId) rowId = await save({ silent: false })
      if (!rowId) throw new Error('save')
      const slug = draftRef.current.slug || makeSlug(draftRef.current.data.name)
      const user = auth.getCurrentUser()
      const d = draftRef.current
      // Private contact details never ride the public row unless the owner
      // explicitly chose to show them.
      const publicData = { ...d.data, links: { ...(d.data.links || {}) } }
      if (!d.data.showEmail) delete publicData.links.email
      if (!d.data.showPhone) delete publicData.phone
      const payload = {
        portfolioId: rowId,
        slug,
        ownerId: user?.id || null,
        name: d.data.name,
        title: d.data.title,
        specialty: d.data.specialty,
        level: d.data.level,
        skills: (d.data.skills || []).slice(0, 8),
        summary: (d.data.bio || '').slice(0, 220),
        layout: d.layout,
        colors: d.colors,
        logo: d.logo,
        webType: d.webType,
        githubUser: d.data.githubUser || '',
        data: publicData,
        listed: !!d.listed,
        updatedAt: new Date().toISOString(),
      }
      await db.upsertShared('gallery', payload, slug, { visibleTo: 'public' })
      await db.update('portfolios', rowId, { slug, published: true, listed: !!d.listed, data: d.data })
      update((x) => { x.slug = slug; x.published = true; x.id = rowId; return x }, false)
      toast('Your portfolio is live', 'success')
      setQrOpen(true)
    } catch (e) {
      toast(
        e?.code === 'RULE_DENIED'
          ? 'The gallery refused that change — try again.'
          : 'Publishing failed. Check your connection and try again.',
        'error',
      )
    } finally {
      setPublishing(false)
    }
  }

  async function unpublish() {
    if (!draft.slug) return
    setPublishing(true)
    try {
      await db.deleteShared('gallery', draft.slug)
      if (draft.id) await db.update('portfolios', draft.id, { published: false })
      update((x) => { x.published = false; return x }, false)
      toast('Taken off the public gallery', 'success')
    } catch {
      toast('Could not unpublish — try again.', 'error')
    } finally {
      setPublishing(false)
    }
  }

  async function toggleListing() {
    const nextListed = !draft.listed
    update((x) => { x.listed = nextListed; return x })
    if (draft.slug && signedIn) {
      try {
        await db.updateShared('gallery', draft.slug, { listed: nextListed })
        toast(nextListed ? 'Listed in Explore' : 'Hidden from Explore, link still works', 'success')
      } catch {
        toast('Could not update the listing', 'error')
      }
    }
  }

  /* ── PDF ───────────────────────────────────────── */
  async function downloadPdf() {
    if (!ready) {
      setShowErrors(true)
      setStep(3)
      if (content.first) {
        toast(content.errors[content.first], 'error')
        scrollToField(content.first)
      } else {
        toast('Finish the checked items before exporting.', 'error')
      }
      return
    }
    setPdfBusy(true)
    try {
      const d = draftRef.current
      const dd = d.data
      const tpl = pdfTemplate(d.pdfTemplate)
      const el = pdfSheetRef.current
      if (!el) throw new Error('no-sheet')
      const base = (dd.name || 'portfolio').trim().replace(/\s+/g, '-').toLowerCase() || 'portfolio'
      const filename = `${base}-${tpl.kind === 'slide' ? 'slides' : 'portfolio'}.pdf`
      // The on-screen sheets ARE the export — same element, same layout engine,
      // so the file cannot drift from the preview the person approved.
      const file = await docs.pdfFromElement(el, {
        size: tpl.kind === 'slide' ? sheetSpec(tpl.id).size : 'A4',
        margin: '0',
        filename,
        title: `${dd.name || 'Portfolio'} — ${tpl.name}`,
      })
      await download.saveFile(file, filename)
      toast('PDF saved', 'success')
    } catch {
      toast('The PDF could not be generated. Try again.', 'error')
    } finally {
      setPdfBusy(false)
    }
  }

  /**
   * The first step alone decides which shelf of templates is offered, so the two
   * can never disagree. A layout that belongs to the other shelf is replaced by
   * the first one that belongs to this one; the palette the person chose stays.
   */
  function chooseOutput(next) {
    update((d) => {
      d.output = next
      const shelf = shelfFor(d.output, d.webType)
      if (shelf && !layoutOnShelf(d.layout, shelf)) {
        const first = templatesForShelf(shelf)[0]
        if (first) d.layout = first.layout
      }
      return d
    })
  }

  function chooseWebType(next) {
    update((d) => {
      d.webType = next
      const shelf = shelfFor(d.output, d.webType)
      if (shelf && !layoutOnShelf(d.layout, shelf)) {
        const first = templatesForShelf(shelf)[0]
        if (first) d.layout = first.layout
      }
      return d
    })
  }

  /* ── step views ────────────────────────────────── */
  const previewNode = <PortfolioPreview data={draft.data} layout={draft.layout} colors={draft.colors} logo={draft.logo} />

  const outputStep = (
    <div className="space-y-4">
      <section className="card p-4 md:p-5">
        <h3 className="font-semibold text-[15px] mb-1">What should we produce?</h3>
        <p className="text-[12.5px] muted mb-4">You can change this later — both outputs come from the same draft.</p>
        <div className="grid sm:grid-cols-3 gap-2.5">
          {[
            { id: 'web', icon: Globe, title: 'Website', body: 'A permanent page with its own link and QR code.' },
            { id: 'pdf', icon: FileDown, title: 'PDF', body: 'A clean document to attach to applications.' },
            { id: 'both', icon: Rocket, title: 'Both', body: 'Website plus a PDF of the same content.' },
          ].map(({ id: oid, icon: Icon, title, body }) => {
            const active = draft.output === oid
            return (
              <button
                key={oid}
                onClick={() => chooseOutput(oid)}
                className="rounded-2xl p-3.5 text-left transition"
                style={{
                  background: active ? 'rgb(var(--color-primary) / 0.07)' : 'var(--surface-2)',
                  border: `1.5px solid ${active ? 'rgb(var(--color-primary))' : 'var(--line)'}`,
                }}
              >
                <Icon size={18} style={{ color: active ? 'rgb(var(--color-primary))' : 'var(--muted)' }} />
                <div className="font-semibold text-[13.5px] mt-2">{title}</div>
                <div className="text-[11.5px] muted leading-relaxed mt-1">{body}</div>
              </button>
            )
          })}
        </div>
      </section>

      {draft.output !== 'pdf' && (
        <section className="card p-4 md:p-5">
          <h3 className="font-semibold text-[15px] mb-1">Static or dynamic?</h3>
          <p className="text-[12.5px] muted mb-4">
            This decides which set of templates you get in the next step — you won’t be asked again.
          </p>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {[
              { id: 'static', icon: Laptop, title: 'Static', body: 'Static Website templates: the classic designs. Written once, nothing on the page moves.' },
              { id: 'dynamic', icon: Sparkles, title: 'Dynamic', body: 'Live Site templates: animated pages with a section nav. Add a GitHub username and it also shows your latest activity.' },
            ].map(({ id: wid, icon: Icon, title, body }) => {
              const active = draft.webType === wid
              return (
                <button
                  key={wid}
                  onClick={() => chooseWebType(wid)}
                  className="rounded-2xl p-3.5 text-left transition"
                  style={{
                    background: active ? 'rgb(var(--color-primary) / 0.07)' : 'var(--surface-2)',
                    border: `1.5px solid ${active ? 'rgb(var(--color-primary))' : 'var(--line)'}`,
                  }}
                >
                  <div className="flex items-center gap-2">
                    <Icon size={16} style={{ color: active ? 'rgb(var(--color-primary))' : 'var(--muted)' }} />
                    <span className="font-semibold text-[13.5px]">{title}</span>
                  </div>
                  <div className="text-[11.5px] muted leading-relaxed mt-1.5">{body}</div>
                </button>
              )
            })}
          </div>
          {draft.webType === 'dynamic' && (
            <p className="text-[11.5px] mt-3 leading-relaxed" style={{ color: 'var(--muted)' }}>
              The live GitHub strip needs a username, which you can add in the Content step. Without one the page simply
              skips it — the Live Site templates need nothing extra.
            </p>
          )}
        </section>
      )}
    </div>
  )

  // The template set is decided by step 1 alone: no second choice, no tabs on
  // this page, and no way to sidestep it. Changing the type means going back to
  // step 1, which is the only control offered here.
  const shelf = shelfFor(draft.output, draft.webType)
  const shelfTemplates = templatesForShelf(shelf)
  const shelfLabel = KIND_LABEL[shelf] || ''
  const chosenTemplate =
    shelfTemplates.find((t) => t.layout === draft.layout && t.colors.primary === draft.colors.primary) ||
    shelfTemplates.find((t) => t.layout === draft.layout)
  const offShelf = Boolean(shelf) && !chosenTemplate
  const holdingLayout = TEMPLATES.find((t) => t.layout === draft.layout) || LAYOUTS.find((l) => l.id === draft.layout)

  const pdfSampleShown = !hasContent(draft.data)
  const pdfPreviewData = pdfSampleShown ? PDF_SAMPLE : draft.data
  const pickPdf = (id) => update((d) => { d.pdfTemplate = id; return d })

  const pdfPicker = (
    <div className="space-y-3">
      <section className="card p-4 md:p-5">
        <div className="flex items-center gap-2 mb-1.5">
          <FileDown size={16} style={{ color: 'rgb(var(--color-primary))' }} />
          <h3 className="font-semibold text-[15px]">PDF templates</h3>
        </div>
        <p className="text-[12.5px] muted leading-relaxed">
          Two families: portrait <strong>documents</strong> and landscape <strong>slides</strong>. Pick one and the
          downloaded file is exactly the design you preview — same pages, same layout. These are the same templates,
          under the same names and in the same two groups, that you can browse on the Templates page.
        </p>
        {pdfSampleShown && (
          <p className="text-[11.5px] muted leading-relaxed mt-2">
            Previews show sample content until you fill in the Content step. Your own words are never replaced by it.
          </p>
        )}
      </section>
      <PdfTemplateGallery
        value={draft.pdfTemplate}
        onChange={pickPdf}
        onPreview={setPdfPreview}
        data={pdfPreviewData}
        colors={draft.colors}
        logo={draft.logo}
        qr={qrDataUrl}
      />
      <PdfImagesCard draft={draft} update={update} />
    </div>
  )

  const layoutStep = draft.output === 'pdf' ? (
    pdfPicker
  ) : (
    <div className="space-y-3">
      <section className="card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-semibold text-[15px]">
              {shelfLabel} templates <span className="font-normal muted">· {shelfTemplates.length}</span>
            </h3>
            <p className="text-[12px] muted mt-0.5">
              From step 1: {draft.output === 'both' ? 'Website + PDF' : 'Website'} ·{' '}
              {draft.webType === 'dynamic' ? 'Dynamic' : 'Static'}
            </p>
          </div>
          <button onClick={() => setStep(0)} className="chip whitespace-nowrap">
            <ArrowLeft size={12} /> Change in step 1
          </button>
        </div>
        <p className="text-[11.5px] muted leading-relaxed mt-2.5">{SHELF_NOTE[shelf]}</p>
      </section>
      {offShelf && (
        <p
          className="text-[11.5px] leading-relaxed rounded-xl p-3"
          style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
        >
          This portfolio still uses <strong>{holdingLayout?.name || draft.layout}</strong>, which sits in the other set.
          Pick one below to switch, or go back to step 1 to keep it.
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        {shelfTemplates.map((t) => {
          const active = chosenTemplate?.id === t.id
          return (
            <button
              key={t.id}
              onClick={() => update((d) => { d.layout = t.layout; d.colors = { ...t.colors }; return d })}
              className="card overflow-hidden text-left transition hover:-translate-y-0.5"
              style={{ borderColor: active ? 'rgb(var(--color-primary))' : 'var(--line)', borderWidth: active ? 2 : 1 }}
            >
              <PreviewFrame className="border-b hairline" style={{ height: 190 }}>
                <PortfolioPreview data={draft.data} layout={t.layout} colors={t.colors} logo={draft.logo} />
              </PreviewFrame>
              <div className="p-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold flex items-center gap-1.5">
                    {t.name}
                    {active && <CheckCircle2 size={14} style={{ color: 'rgb(var(--color-primary))' }} />}
                  </div>
                  <div className="text-[11.5px] muted leading-snug mt-0.5">{t.blurb}</div>
                </div>
              </div>
            </button>
          )
        })}
      </div>
      {draft.output === 'both' && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <FileDown size={15} style={{ color: 'rgb(var(--color-primary))' }} />
            <h3 className="font-semibold text-[15px]">Your PDF</h3>
            <span className="chip text-[10.5px]">{pdfTemplate(draft.pdfTemplate).name}</span>
          </div>
          {pdfPicker}
        </div>
      )}
    </div>
  )

  const colorStep = (
    <div className="space-y-4">
      <section className="card p-4 md:p-5">
        <h3 className="font-semibold text-[15px] mb-1">Palettes</h3>
        <p className="text-[12.5px] muted mb-4">Tap one to apply it to the whole portfolio.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {PALETTES.map((p) => {
            const active = draft.colors.primary === p.primary && draft.colors.accent === p.accent && draft.colors.bg === p.bg
            return (
              <button
                key={p.id}
                onClick={() => update((d) => { d.colors = { ...p }; return d })}
                className="rounded-2xl p-2.5 text-left transition"
                style={{ border: `1.5px solid ${active ? 'rgb(var(--color-primary))' : 'var(--line)'}`, background: 'var(--surface)' }}
              >
                <div className="rounded-xl h-14 flex overflow-hidden mb-2" style={{ border: '1px solid rgba(0,0,0,.08)' }}>
                  <div className="flex-1" style={{ background: p.bg }} />
                  <div className="flex-1" style={{ background: p.primary }} />
                  <div className="flex-1" style={{ background: p.accent }} />
                </div>
                <div className="text-[12px] font-semibold flex items-center gap-1">
                  {p.name} {active && <Check size={11} />}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <section className="card p-4 md:p-5">
        <h3 className="font-semibold text-[15px] mb-1">Custom colours</h3>
        <p className="text-[12.5px] muted mb-4">Pick your own. Check the preview — contrast matters more than taste.</p>
        <div className="grid sm:grid-cols-3 gap-3">
          {[
            { key: 'primary', label: 'Primary' },
            { key: 'accent', label: 'Accent' },
            { key: 'bg', label: 'Background' },
          ].map(({ key, label }) => (
            <Field key={key} label={label}>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.colors[key]}
                  onChange={(e) => update((d) => { d.colors[key] = e.target.value; return d })}
                  className="w-10 h-10 rounded-lg bg-transparent"
                  style={{ border: '1px solid var(--line)' }}
                />
                <input
                  className="input !py-2 !text-[12.5px] font-mono"
                  value={draft.colors[key]}
                  onChange={(e) => update((d) => { d.colors[key] = e.target.value; return d })}
                />
              </div>
            </Field>
          ))}
        </div>
      </section>
    </div>
  )

  const publishStep = (
    <div className="space-y-4">
      <section className="card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h3 className="font-semibold text-[15px]">Before it goes out</h3>
          <Segmented
            value={theme}
            onChange={() => toggle()}
            options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
          />
        </div>
        <ul className="space-y-2">
          {dataChecks.map((c) => (
            <li key={c.label} className="flex items-start gap-2 text-[12.5px]">
              <span className="mt-0.5 w-4 h-4 rounded-full grid place-items-center shrink-0"
                    style={{ background: c.ok ? 'rgb(var(--color-primary))' : 'var(--surface-3)', color: 'var(--on-primary)' }}>
                {c.ok ? <Check size={10} /> : null}
              </span>
              <span style={{ color: c.ok ? 'var(--ink)' : 'var(--muted)' }}>{c.label}</span>
              {!c.ok && (
                <button onClick={() => setStep(3)} className="ml-auto text-[11px] font-semibold shrink-0" style={{ color: 'rgb(var(--color-primary))' }}>
                  Add
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="text-[11.5px] muted mt-3 leading-relaxed">
          Nothing publishes until you press the button below. Every AI rewrite you accepted is already in the text above.
        </p>
      </section>

      <section className="card p-4 md:p-5 space-y-3">
        <h3 className="font-semibold text-[15px]">Website</h3>
        {draft.published && draft.slug ? (
          <>
            <div className="rounded-2xl p-3 flex items-center gap-2" style={{ background: 'var(--surface-2)' }}>
              <Globe size={15} className="shrink-0 muted" />
              <span className="text-[12px] truncate flex-1">{publicUrlFor(draft.slug)}</span>
              <a href={publicUrlFor(draft.slug)} target="_blank" rel="noreferrer" className="shrink-0 muted"><ExternalLink size={14} /></a>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="soft" onClick={publish} loading={publishing}><Upload size={15} /> Update live page</Button>
              <Button variant="soft" onClick={() => setQrOpen(true)}><QrCode size={15} /> QR code</Button>
              <Button variant="ghost" onClick={unpublish} disabled={publishing}>Take offline</Button>
            </div>
            <label className="flex items-start gap-2.5 text-[12.5px] cursor-pointer pt-1">
              <input type="checkbox" checked={draft.listed} onChange={toggleListing} className="mt-0.5 w-4 h-4 accent-[rgb(var(--color-primary))]" />
              <span>Also list it in <strong>Explore Portfolios</strong> so employers can find and contact you.<br />
                <span className="muted">Opt-in. You can unlist or remove it at any time from the dashboard.</span>
              </span>
            </label>
          </>
        ) : (
          <>
            <p className="text-[12.5px] muted leading-relaxed">Publishes to a permanent address in the Explore gallery.</p>
            <label className="flex items-start gap-2.5 text-[12.5px] cursor-pointer">
              <input type="checkbox" checked={draft.listed} onChange={toggleListing} className="mt-0.5 w-4 h-4 accent-[rgb(var(--color-primary))]" />
              <span>List it in <strong>Explore Portfolios</strong> so employers can find and contact you.<br />
                <span className="muted">Opt-in. The link works either way, and you can unlist at any time.</span>
              </span>
            </label>
            <Button onClick={publish} loading={publishing}>
              <Rocket size={15} /> Publish portfolio
            </Button>
          </>
        )}
      </section>

      <section className="card p-4 md:p-5 space-y-3">
        <h3 className="font-semibold text-[15px]">PDF</h3>
        <p className="text-[12.5px] muted leading-relaxed">
          <strong>{pdfTemplate(draft.pdfTemplate).name}</strong> —{' '}
          {pdfTemplate(draft.pdfTemplate).kind === 'slide' ? 'landscape slides' : 'a portrait document'}, built from this
          draft and downloaded exactly as previewed
          {draft.slug ? ', with your QR code on the last page' : ''}.
          {isPremium(draft.layout) && (
            <>
              {' '}Your website uses a Live Site template, so the PDF and the website are two different designs.
            </>
          )}
          {draft.output === 'pdf' && (
            <>
              {' '}A QR code needs an address, and PDF-only portfolios do not have one —{' '}
              <button onClick={() => setConfirmOffline(true)} className="underline font-semibold" style={{ color: 'rgb(var(--color-primary))' }}>
                host an online version
              </button>
              .
            </>
          )}
        </p>
        <Button variant="soft" onClick={downloadPdf} loading={pdfBusy}>
          <FileDown size={15} /> Download PDF
        </Button>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => navigate('/dashboard')}>Go to dashboard <ArrowRight size={15} /></Button>
        <Button variant="ghost" onClick={() => navigate('/review')}>Review my portfolio</Button>
      </div>
    </div>
  )

  const stepBody = [outputStep, layoutStep, colorStep,
    <ContentStep key="content" draft={draft} update={update} errors={content.errors} showErrors={showErrors} />,
    <BrandingStep key="branding" draft={draft} update={update} />,
    publishStep][step]

  if (!loaded) {
    return (
      <div className="h-full grid place-items-center">
        <div className="flex items-center gap-2.5 muted text-sm"><Spinner /> Loading your draft…</div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col" style={{ background: 'rgb(var(--color-bg))' }}>
      {/* top bar */}
      <header className="shrink-0 border-b hairline pt-[env(safe-area-inset-top,0px)]" style={{ background: 'var(--surface)' }}>
        <div className="px-3 md:px-6 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 md:gap-3">
          <button onClick={() => navigate('/dashboard')} className="w-9 h-9 shrink-0 grid place-items-center rounded-full hover:bg-[var(--surface-2)]" aria-label="Back to dashboard">
            <ArrowLeft size={17} />
          </button>
          <div className="min-w-0 flex-1 basis-[7rem]">
            <div className="text-[13.5px] font-semibold truncate">{draft.data.name || 'Untitled portfolio'}</div>
            <div className="text-[10.5px] muted leading-tight truncate">
              {saving ? 'Saving…' : savedAt ? `Saved ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : signedIn ? 'Auto-saves as you type' : 'Sign in to save'}
            </div>
          </div>
          {/* Controls stay whole and drop to a second row on narrow screens rather than
              being squeezed or pushed off the edge. */}
          <div className="flex items-center gap-1 md:gap-2 shrink-0 ml-auto">
            <button onClick={undo} disabled={!state.past.length} className="w-9 h-9 grid place-items-center rounded-full hover:bg-[var(--surface-2)] disabled:opacity-30" aria-label="Undo">
              <Undo2 size={16} />
            </button>
            <button onClick={redo} disabled={!state.future.length} className="w-9 h-9 grid place-items-center rounded-full hover:bg-[var(--surface-2)] disabled:opacity-30" aria-label="Redo">
              <Redo2 size={16} />
            </button>
            <button onClick={() => setPreviewOpen(true)} className="lg:hidden w-9 h-9 grid place-items-center rounded-full hover:bg-[var(--surface-2)]" aria-label="Preview">
              <Smartphone size={17} />
            </button>
            <Button variant="soft" className="!min-h-[36px] !py-1.5 !px-2.5 md:!px-3 text-xs" onClick={() => setAssistantOpen(true)}>
              <Bot size={15} /> <span>Assistant</span>
            </Button>
          </div>
        </div>

        {/* progress */}
        <div className="px-3 md:px-6 pb-2.5">
          <div className="flex items-center gap-1.5 mb-1.5">
            {STEPS.map((s, i) => (
              <button
                key={s.key}
                onClick={() => goToStep(i)}
                className="flex-1 h-1.5 rounded-full transition-all"
                style={{ background: i <= step ? 'rgb(var(--color-primary))' : 'var(--surface-3)' }}
                aria-label={`Step ${i + 1}: ${s.label}`}
              />
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold" style={{ color: 'rgb(var(--color-primary))' }}>
              Step {step + 1} of {STEPS.length} · {STEPS[step].label}
            </span>
            {!signedIn && (
              <button
                onClick={() => {
                  const here = draftRef.current?.id ? `/build/${draftRef.current.id}` : '/build'
                  rememberDestination(here)
                  navigate(signInPath(here))
                }}
                className="text-[11px] font-semibold underline"
              >
                Sign in to save
              </button>
            )}
          </div>
        </div>
      </header>

      {/* body */}
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 overflow-y-auto px-3 md:px-6 py-4 pb-[calc(6rem+env(safe-area-inset-bottom,0px))]">
            <div className="max-w-2xl mx-auto w-full animate-fade" key={step}>{stepBody}</div>
          </div>
          <div className="shrink-0 border-t hairline px-3 md:px-6 py-2.5 flex items-center justify-between gap-2 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))]"
               style={{ background: 'var(--surface)' }}>
            <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              <ArrowLeft size={15} /> Back
            </Button>
            <span className="text-[11px] muted hidden sm:block">{STEPS[step].label}</span>
            {step < STEPS.length - 1 ? (
              <Button onClick={goNext}>
                Next <ArrowRight size={15} />
              </Button>
            ) : (
              <Button variant="accent" onClick={publish} loading={publishing}>
                <Rocket size={15} /> {draft.published ? 'Update' : 'Publish'}
              </Button>
            )}
          </div>
        </div>

        {/* desktop live preview */}
        <aside className="hidden lg:flex w-[44%] xl:w-[46%] shrink-0 flex-col border-l hairline" style={{ background: 'var(--surface-2)' }}>
          <div className="flex items-center justify-between px-4 py-2.5 border-b hairline shrink-0">
            <span className="text-[11px] font-bold uppercase tracking-wider muted flex items-center gap-1.5">
              <Sparkles size={12} /> Live preview
            </span>
            <span className="text-[11px] muted">{TEMPLATES.find((t) => t.layout === draft.layout && t.colors.primary === draft.colors.primary)?.name || LAYOUTS.find((l) => l.id === draft.layout)?.name}</span>
          </div>
          <div className="flex-1 overflow-hidden p-3">
            <PreviewFrame className="h-full rounded-2xl" style={{ height: '100%' }}>
              {previewNode}
            </PreviewFrame>
          </div>
        </aside>
      </div>

      {/* mobile preview sheet */}
      {previewOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex flex-col" style={{ background: 'var(--surface)' }}>
          <div className="flex items-center justify-between px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] border-b hairline">
            <span className="text-[13px] font-semibold">Live preview</span>
            <Button variant="soft" className="!min-h-[34px] !py-1 text-xs" onClick={() => setPreviewOpen(false)}>Close</Button>
          </div>
          <div className="flex-1 overflow-hidden p-2">
            <PreviewFrame style={{ height: '100%' }}>{previewNode}</PreviewFrame>
          </div>
        </div>
      )}

      <AssistantPanel open={assistantOpen} onClose={() => setAssistantOpen(false)} draft={draft} onActions={applyActions} />
      <QRPanel
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        slug={draft.slug}
        name={draft.data.name}
        title={draft.data.title}
        colors={draft.colors}
        logo={draft.logo}
      />

      <PdfPreviewModal
        open={Boolean(pdfPreview)}
        templateId={pdfPreview || draft.pdfTemplate}
        data={pdfPreviewData}
        colors={draft.colors}
        logo={draft.logo}
        qr={qrDataUrl}
        onClose={() => setPdfPreview('')}
        onUse={(id) => {
          pickPdf(id)
          setPdfPreview('')
          toast(`${pdfTemplate(id).name} selected for your PDF`, 'success')
        }}
        using={pdfPreview === draft.pdfTemplate}
      />

      {/* Off-screen, full size: this is the document that gets exported, so the
          file and the preview are the same rendering. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-20000px', top: 0, pointerEvents: 'none' }}>
        <div ref={pdfSheetRef}>
          <PdfSheets
            templateId={draft.pdfTemplate || DEFAULT_PDF_TEMPLATE}
            data={draft.data}
            colors={draft.colors}
            logo={draft.logo}
            qr={qrDataUrl}
          />
        </div>
      </div>

      {/* hidden QR for the PDF */}
      {draft.slug && (
        <div style={{ position: 'absolute', left: -9999, top: 0, opacity: 0, pointerEvents: 'none' }}>
          <QRCodeCanvas ref={pdfQrRef} value={publicUrlFor(draft.slug)} size={512} level="M" bgColor="#FFFFFF" fgColor={draft.colors.primary} marginSize={2} />
        </div>
      )}

      <Modal
        open={confirmOffline}
        onClose={() => setConfirmOffline(false)}
        title="Host an online version?"
        subtitle="PDF-only portfolios still need a page for the QR code to open."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOffline(false)}>No thanks</Button>
            <Button
              onClick={() => {
                update((d) => { d.output = 'both'; return d })
                setConfirmOffline(false)
                toast('Website output turned on — publish when the content is ready', 'success')
              }}
            >
              Turn on the website
            </Button>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed muted">
          You chose PDF only. A QR code needs an address — if you want one, turn on the website output in step 1
          and publish. Nothing is hosted unless you press publish.
        </p>
      </Modal>
    </div>
  )
}
