import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, CheckCircle2, ClipboardPaste, Copy, Download, FileText, Link2,
  Globe, MinusCircle, RefreshCw, ScanSearch, Upload, Wand2,
} from 'lucide-react'
import { Button, Field, ScoreRing, SectionHead, Segmented, Spinner, useToast } from '../components/ui'
import { ai } from '../lib/ai'
import { storage } from '../lib/storage'
import { docs } from '../lib/docs'
import { download } from '../lib/download'
import { auth } from '../lib/auth'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { apiFetch } from '../lib/supabase'
import FixModal from '../components/review/FixModal'

const CRITERIA = [
  { key: 'content', label: 'Content quality', weight: 18, hint: 'Specific, credible, free of filler', basis: 'Evidence over claims · plain-language writing' },
  { key: 'about', label: 'About me', weight: 14, hint: 'Who you are, what you build, why', basis: 'Role + focus + proof in the first lines' },
  { key: 'projects', label: 'Project presentation', weight: 18, hint: 'Problem, stack, outcome', basis: 'STAR / CAR: problem → action → result' },
  { key: 'design', label: 'Design & visual hierarchy', weight: 12, hint: 'Needs the rendered page', basis: 'Nielsen’s heuristics · visual hierarchy · consistency' },
  { key: 'readability', label: 'Readability', weight: 10, hint: 'Sentence length, scanning, structure', basis: 'Sentence length · Flesch score · F-pattern scanning' },
  { key: 'completeness', label: 'Completeness', weight: 10, hint: 'Contact info, links, gaps', basis: 'What recruiters look for first' },
  { key: 'responsiveness', label: 'Responsiveness', weight: 6, hint: 'Needs the live page on devices', basis: 'WCAG 2.2 · 1.4.10 Reflow · phone layout' },
  { key: 'accessibility', label: 'Accessibility', weight: 6, hint: 'Needs the markup and DOM', basis: 'WCAG 2.2 level AA' },
  { key: 'performance', label: 'Performance', weight: 6, hint: 'Needs the live page to measure', basis: 'Google Core Web Vitals' },
]

const LAST_KEY = 'pg:lastReview'
// A review that was on screen when the account screen opened is parked here so
// the round trip through sign-in does not throw it away.
const REVIEW_KEEP = 'pg:review-in-progress'

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 }
const PRIORITY_COLOR = { high: '#dc2626', medium: '#d97706', low: '#64748b' }

const weightOf = (key) => CRITERIA.find((c) => c.key === key)?.weight || 1
const labelOf = (key) => CRITERIA.find((c) => c.key === key)?.label || key

function scoreOf(review) {
  const analysed = (review?.scores || []).filter((s) => s.analyzed)
  if (!analysed.length) return 0
  const sum = analysed.reduce((acc, s) => acc + s.score * weightOf(s.key), 0)
  const w = analysed.reduce((acc, s) => acc + weightOf(s.key), 0)
  return Math.round(sum / w)
}

function whenLabel(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  } catch {
    return ''
  }
}

/**
 * Readability numbers measured from the text itself, so the reviewer cites them
 * instead of estimating. Flesch Reading Ease only applies to English.
 */
function readabilityStats(raw) {
  const text = String(raw || '').replace(/https?:\/\/\S+/g, ' ')
  const sentences = text.split(/(?<=[.!?؟])\s+|\n+/).map((x) => x.trim()).filter((x) => x.split(/\s+/).length >= 3)
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w))
  if (sentences.length < 2 || words.length < 30) return null
  const lens = sentences.map((x) => x.split(/\s+/).length)
  const avg = lens.reduce((a, b) => a + b, 0) / lens.length
  const long = lens.filter((n) => n > 25).length
  const latin = (text.match(/[a-z]/gi) || []).length > (text.match(/[\u0600-\u06FF]/g) || []).length
  let flesch = null
  if (latin) {
    const syl = (w) => {
      const x = w.toLowerCase().replace(/[^a-z]/g, '')
      if (!x) return 0
      if (x.length <= 3) return 1
      const m = x.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g)
      return Math.max(1, m ? m.length : 1)
    }
    const syllables = words.reduce((a, w) => a + syl(w), 0)
    flesch = Math.round(206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syllables / words.length))
  }
  return { words: words.length, sentences: sentences.length, avgWords: Math.round(avg * 10) / 10, longSentences: long, flesch }
}

function readabilityLine(stats) {
  if (!stats) return ''
  return `MEASURED READABILITY: ${stats.words} words in ${stats.sentences} sentences; average ${stats.avgWords} words per sentence; ${stats.longSentences} sentences longer than 25 words${stats.flesch !== null ? `; Flesch Reading Ease ${stats.flesch}` : ' (Flesch not applicable to this language)'}.`
}

/** A PortfolioGenie link on this site (…/#/p/<slug>) — the slug, or ''. */
function ownSlugOf(link) {
  try {
    const u = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`)
    if (u.host !== window.location.host) return ''
    const m = u.hash.match(/^#\/p\/([^/?#]+)/)
    return m ? decodeURIComponent(m[1]) : ''
  } catch {
    return ''
  }
}

/** What the page reader found, as text the reviewer can read and cite. */
function pageToText(page) {
  const c = page.checks || {}
  const lines = [
    `WEBSITE: ${page.finalUrl || page.url}`,
    page.title && `TITLE: ${page.title}`,
    page.description && `META DESCRIPTION: ${page.description}`,
    page.headings?.length && `HEADINGS:\n${page.headings.join('\n')}`,
    page.links?.length && `LINKS:\n${page.links.slice(0, 40).map((l) => `${l.text || '(no text)'} -> ${l.href}`).join('\n')}`,
    `MEASURED ON THE LIVE PAGE (one load from a server, not a full audit):
- load time ~${c.loadSeconds}s, ${c.requests} requests${c.transferKB ? `, ~${c.transferKB} KB transferred` : ''}, HTTPS: ${c.https ? 'yes' : 'no'}
- viewport meta tag: ${c.viewportMeta ? 'yes' : 'no'}; sideways scrolling on a 390px phone: ${c.horizontalScrollPhone ? 'yes' : 'no'}; on desktop: ${c.horizontalScrollDesktop ? 'yes' : 'no'}
- h1 headings: ${c.h1Count}; landmarks: ${(c.landmarks || []).join(', ') || 'none'}; page language set: ${page.lang ? page.lang : 'no'}
- images: ${c.images}, without alt text: ${c.imagesWithoutAlt}; buttons without an accessible name: ${c.buttonsWithoutName}; form fields without a label: ${c.inputsWithoutLabel}
- text contrast (WCAG 1.4.3): ${c.contrastChecked ?? 0} text elements checked, ${c.contrastFailures ?? 0} below the minimum${c.contrastExamples?.length ? ` (e.g. ${c.contrastExamples.map((e) => `"${e.text}" ${e.ratio}:1`).join('; ')})` : ''}; smallest body font: ${c.smallestFontPx ?? '?'}px
- Core Web Vitals (lab, one load): FCP ${c.fcpMs ? `${(c.fcpMs / 1000).toFixed(1)}s` : 'n/a'}, LCP ${c.lcpMs ? `${(c.lcpMs / 1000).toFixed(1)}s` : 'n/a'}, CLS ${c.cls ?? 'n/a'}`,
    `PAGE TEXT:\n${page.text}`,
  ]
  return lines.filter(Boolean).join('\n\n')
}

export default function Review() {
  const navigate = useNavigate()
  const toast = useToast()
  const requireAuth = useRequireAuth()
  const [mode, setMode] = useState('url')
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [pdf, setPdf] = useState(null)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  // The stored review from an earlier visit — used for the reopen strip and as
  // the "previous score" baseline.
  const [lastSaved, setLastSaved] = useState(null)
  const [compareBase, setCompareBase] = useState(null)
  const [fixing, setFixing] = useState(false)
  const [fixOpen, setFixOpen] = useState(false)
  const [showPaste, setShowPaste] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const fileRef = useRef(null)
  const textRef = useRef(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LAST_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        setLastSaved(parsed)
        setCompareBase(parsed)
      }
    } catch {}
  }, [])

  // Back from the account screen: pick the review up again.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(REVIEW_KEEP)
      if (!raw) return
      sessionStorage.removeItem(REVIEW_KEEP)
      setResult(JSON.parse(raw))
      toast('Your review is still here — carry on where you left off', 'success')
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const analysed = (result?.scores || []).filter((s) => s.analyzed)
  const skipped = (result?.scores || []).filter((s) => !s.analyzed)
  const weighted = useMemo(() => scoreOf(result), [result])
  const baseScore = compareBase ? scoreOf(compareBase) : null

  // Highest impact first — the order the AI already implies with its priority.
  const orderedSuggestions = useMemo(() => {
    const list = result?.suggestions || []
    return [...list].sort(
      (a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1),
    )
  }, [result])
  const highCount = orderedSuggestions.filter((s) => s.priority === 'high').length

  const chars = text.trim().length

  function changeMode(next) {
    setMode(next)
    setError('')
  }

  async function pasteFromClipboard() {
    try {
      const clip = await navigator.clipboard.readText()
      if (!clip || !clip.trim()) return toast('Your clipboard is empty.', 'error')
      setText(clip)
      setError('')
      toast('Pasted — check it before scoring', 'success')
    } catch {
      toast('Your browser would not let us read the clipboard. Paste into the box instead.', 'error')
    }
  }

  function reopen(review) {
    setResult(review)
    setText(review.text || '')
    // Comparing a review against itself would show a meaningless 0-pt change.
    setCompareBase(null)
    setShowAll(false)
  }

  async function analyse() {
    setError('')
    let sourceText = text
    let pdfUrl = ''
    let shots = []
    let kind = mode === 'pdf' ? 'pdf' : 'text'
    if (mode === 'pdf') {
      if (!pdf) return setError('Choose a PDF first.')
      if (pdf.size > 20 * 1024 * 1024) {
        return setError(`This PDF is ${(pdf.size / 1024 / 1024).toFixed(1)} MB — the limit is 20 MB. Export a smaller PDF (fewer or compressed images), or score the website link instead.`)
      }
    } else if (mode === 'url') {
      if (!url.trim() && !text.trim()) return setError('Paste your website link first.')
    } else if (!text.trim()) {
      return setError('Paste your portfolio text first.')
    }

    setBusy(true)
    try {
      let res
      if (mode === 'pdf') {
        setStage('Uploading your PDF…')
        const up = await storage.upload(pdf, pdf.name)
        pdfUrl = up.url
        setStage('Reading and scoring…')
        res = await ai.run(buildPrompt('the attached portfolio PDF', { pdf: true }), { pdfs: [pdfUrl], json: true })
      } else if (mode === 'url' && url.trim() && !(showPaste && text.trim())) {
        setStage('Opening your site like a visitor would…')
        let page
        try {
          page = await apiFetch('/api/page', { url: url.trim() }, { timeoutMs: 90_000 })
        } catch (e) {
          setShowPaste(true)
          setError(`${e?.message || 'The site could not be opened.'} You can paste the page text below instead.`)
          return
        }
        sourceText = `${pageToText(page)}\n\n${readabilityLine(readabilityStats(page.text))}`
        shots = [page.shots?.desktop, page.shots?.mobile].filter(Boolean)
        kind = 'live'
        setStage('Reading and scoring…')
        res = await ai.run(buildPrompt(sourceText.slice(0, 18000), { live: true, shots: shots.length }), { images: shots, json: true })
      } else {
        setStage('Scoring your content…')
        const stats = readabilityLine(readabilityStats(sourceText))
        res = await ai.run(buildPrompt(`${sourceText.slice(0, 14000)}${stats ? `\n\n${stats}` : ''}`), { json: true })
      }
      const json = res.json
      if (!json || !Array.isArray(json.scores)) throw new Error('shape')
      const normalised = CRITERIA.map((c) => {
        const found = json.scores.find((s) => s.key === c.key)
        return {
          key: c.key,
          score: Math.max(0, Math.min(100, Number(found?.score) || 0)),
          analyzed: !!found?.analyzed,
          note: found?.note || '',
        }
      })
      const payload = {
        at: new Date().toISOString(),
        source: mode === 'pdf' ? 'PDF upload' : mode === 'url' ? `Link: ${url || 'pasted text'}` : 'Pasted text',
        url: mode === 'url' ? url.trim() : '',
        ownSlug: mode === 'url' ? ownSlugOf(url.trim()) : '',
        shots,
        scores: normalised,
        summary: json.summary || '',
        strengths: Array.isArray(json.strengths) ? json.strengths.slice(0, 6) : [],
        weaknesses: Array.isArray(json.weaknesses) ? json.weaknesses.slice(0, 6) : [],
        suggestions: Array.isArray(json.suggestions) ? json.suggestions.slice(0, 6) : [],
        lineEdits: Array.isArray(json.lineEdits)
          ? json.lineEdits.filter((e) => e && e.quote && e.rewrite && e.quote.trim() !== e.rewrite.trim()).slice(0, 10)
          : [],
        kind,
        overall: json.overall || null,
        text: sourceText.slice(0, 12000),
      }
      // Keep the previous review as the baseline, not this brand-new one.
      setCompareBase(lastSaved)
      setResult(payload)
      setLastSaved(payload)
      setCopied(false)
      try { localStorage.setItem(LAST_KEY, JSON.stringify(payload)) } catch {}
      if (!payload.suggestions.length) toast('Scored — no major changes suggested', 'success')
    } catch (e) {
      setError(
        e?.code === 'QUOTA_EXCEEDED'
          ? 'The AI usage limit was reached for now. Wait a minute, then try again.'
          : e?.code === 'PAYLOAD_TOO_LARGE'
            ? 'This file is larger than 20 MB. Export a smaller PDF, or score the website link instead.'
            : e?.code === 'PROVIDER_UNAVAILABLE'
              ? 'The AI is very busy right now. Wait a moment, then press Score again.'
            : e?.code === 'TIMEOUT'
              ? 'The analysis took too long. Try again, or paste a shorter excerpt.'
              : `The analysis did not come back. Try again, or paste a shorter excerpt.${e?.status && e?.message ? ` (${e.message})` : ''}`,
      )
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  async function copyFixes() {
    if (!result) return
    const body = orderedSuggestions
      .map((s, i) => {
        const lines = [`${i + 1}. [${(s.priority || 'medium').toUpperCase()}] ${s.title}`]
        if (s.why) lines.push(`   Why: ${s.why}`)
        if (s.before) lines.push(`   Before: ${s.before}`)
        if (s.after) lines.push(`   After: ${s.after}`)
        return lines.join('\n')
      })
      .join('\n\n')
    if (!body) return toast('There are no fixes to copy from this review.', 'error')
    try {
      await navigator.clipboard.writeText(
        `Portfolio review — ${weighted}% (${whenLabel(result.at)})\n\n${result.summary || ''}\n\n${body}`,
      )
      setCopied(true)
      toast('Fixes copied to your clipboard', 'success')
      setTimeout(() => setCopied(false), 2400)
    } catch {
      toast('Your browser would not let us use the clipboard.', 'error')
    }
  }

  async function downloadReport() {
    if (!result) return
    setExporting(true)
    try {
      const file = await docs.pdf(reportSpec(result, weighted, analysed.length), {
        filename: 'portfolio-review.pdf',
      })
      await download.saveFile(file, 'portfolio-review.pdf')
      toast('Report saved to your device', 'success')
    } catch {
      toast('The report could not be generated. Try again in a moment.', 'error')
    } finally {
      setExporting(false)
    }
  }

  function fixIt() {
    if (!result) return
    // Fix It For Me writes into the builder, so it needs an account first. The
    // review itself is parked across the round trip, not thrown away.
    if (!auth.isAuthenticated()) {
      try { sessionStorage.setItem(REVIEW_KEEP, JSON.stringify(result)) } catch {}
      toast('Log in to apply these improvements — your review is kept.', 'error')
      requireAuth('/review')
      return
    }
    setFixOpen(true)
  }

  /** Starts a NEW portfolio from the reviewed text (when there is none to improve). */
  async function startNewFromReview() {
    if (!result) return
    if (!result.text) {
      toast('This review has no text to import — start a portfolio in the builder instead.', 'error')
      return
    }
    setFixing(true)
    try {
      const { json } = await ai.run(
        `The text below is a developer's existing portfolio. Convert it into structured portfolio content, using ONLY facts that appear in the text. Leave a field empty rather than inventing anything.

TEXT:
"""
${result.text}
"""

Return JSON:
{ "data": { "name": "", "title": "", "bio": "", "specialty": "Front-End|Back-End|Full-Stack|Mobile|UI/UX|Data/AI|DevOps|Game Dev", "level": "Student|Junior|Mid-level|Senior|Lead", "location": "", "skills": [], "projects": [{ "name": "", "description": "", "tech": [] }], "experience": [{ "role": "", "company": "", "period": "", "description": "" }], "education": [{ "school": "", "degree": "", "period": "" }], "links": { "email": "", "github": "", "linkedin": "", "website": "" } } }`,
        { json: true },
      )
      if (!json?.data) throw new Error('shape')
      const data = {
        ...json.data,
        projects: (json.data.projects || []).filter((p) => p.name).map((p) => ({ ...p, id: crypto.randomUUID(), tech: p.tech || [] })),
        experience: (json.data.experience || []).map((e) => ({ ...e, id: crypto.randomUUID() })),
        education: (json.data.education || []).map((e) => ({ ...e, id: crypto.randomUUID() })),
        testimonials: [],
      }
      localStorage.setItem('pg:fixit', JSON.stringify({ data, from: result.at }))
      setFixOpen(false)
      toast('Content imported — review every line before publishing', 'success')
      navigate('/build?fix=1')
    } catch (e) {
      toast(
        e?.code === 'QUOTA_EXCEEDED' ? 'The AI usage limit was reached for now. Wait a minute, then try again.' : 'That import failed. Try again in a moment.',
        'error',
      )
    } finally {
      setFixing(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
      <SectionHead
        eyebrow="Portfolio review"
        title="Score what a recruiter actually sees"
        body="Paste your website link, upload a PDF or paste your text. Only what can genuinely be checked is scored — the rest is marked as not analysed instead of guessed."
      />

      {!result && (
        <div className="card p-4 md:p-6">
          <Segmented
            value={mode}
            onChange={changeMode}
            options={[
              { value: 'url', label: 'Website link' },
              { value: 'pdf', label: 'Upload PDF' },
              { value: 'text', label: 'Paste text' },
            ]}
          />

          <div className="mt-4">
            {mode === 'text' && (
              <div>
                <div className="flex items-end justify-between gap-2 mb-1.5">
                  <span className="label !mb-0">Your portfolio text</span>
                  <button
                    onClick={pasteFromClipboard}
                    className="text-[11px] font-semibold muted inline-flex items-center gap-1 transition hover:opacity-70"
                    style={{ minHeight: 24 }}
                  >
                    <ClipboardPaste size={12} /> Paste from clipboard
                  </button>
                </div>
                <textarea
                  ref={textRef}
                  className="input min-h-[220px] leading-relaxed text-[13px]"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); analyse() }
                  }}
                  placeholder="Paste from your About section through your projects and contact details…"
                />
                <div className="flex items-start justify-between gap-3 mt-1.5">
                  <span className="text-[11px] muted leading-relaxed">
                    Open your site, select everything, copy and paste it here. Formatting is not needed.
                  </span>
                  <span className="text-[11px] muted tabular-nums shrink-0">
                    {chars ? `${chars.toLocaleString()} chars` : 'empty'}
                  </span>
                </div>
              </div>
            )}

            {mode === 'url' && (
              <>
                <Field label="Portfolio link">
                  <div className="relative">
                    <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 muted" />
                    <input
                      className="input !pl-9"
                      value={url}
                      onChange={(e) => { setUrl(e.target.value); setError('') }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); analyse() } }}
                      placeholder="https://yoursite.dev"
                      inputMode="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      dir="ltr"
                    />
                  </div>
                </Field>
                <div className="mt-3 rounded-2xl p-3.5 text-[12.5px] leading-relaxed flex gap-2.5"
                     style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                  <Globe size={15} className="shrink-0 mt-0.5" style={{ color: 'rgb(var(--color-primary))' }} />
                  <span>
                    We open your site the way a visitor would — React and other app sites included — read every section,
                    check its links, speed and basic accessibility, and look at it on a laptop and a phone. Works with
                    PortfolioGenie links too.
                  </span>
                </div>
                {!showPaste ? (
                  <button onClick={() => setShowPaste(true)} className="text-[11.5px] muted underline underline-offset-2 mt-2.5">
                    Site behind a login? Paste its text instead
                  </button>
                ) : (
                  <Field label="Page text (used instead of opening the link)" className="mt-3">
                    <textarea
                      className="input min-h-[160px] leading-relaxed text-[13px]"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Open the site, press Ctrl/Cmd + A, then Ctrl/Cmd + C, and paste here…"
                    />
                  </Field>
                )}
              </>
            )}

            {mode === 'pdf' && (
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => { setPdf(e.target.files?.[0] || null); setError('') }}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  className="w-full rounded-2xl p-8 text-center transition hover:opacity-90"
                  style={{ border: '2px dashed var(--line-strong)', background: 'var(--surface-2)' }}
                >
                  <Upload size={22} className="mx-auto mb-2 muted" />
                  <div className="text-[13.5px] font-semibold">{pdf ? pdf.name : 'Choose a PDF'}</div>
                  <div className="text-[11.5px] muted mt-1">{pdf ? `${Math.round(pdf.size / 1024)} KB — tap to change` : 'Up to 8MB'}</div>
                </button>
              </div>
            )}
          </div>

          <div aria-live="polite">
            {error && (
              <p className="text-[12.5px] mt-3 leading-relaxed" style={{ color: 'var(--warn-ink)' }}>{error}</p>
            )}
          </div>

          <div className="mt-4 flex items-center gap-3">
            <Button onClick={analyse} loading={busy}>
              <ScanSearch size={15} /> {busy ? 'Scoring' : 'Score my portfolio'}
            </Button>
            {busy && <span className="text-[12px] muted flex items-center gap-1.5"><Spinner size={13} />{stage}</span>}
          </div>
          <p className="text-[11.5px] muted mt-3 leading-relaxed">
            What you submit is only used to calculate this score.
          </p>

          {lastSaved && (
            <button
              onClick={() => reopen(lastSaved)}
              className="mt-4 w-full flex items-center gap-2.5 rounded-2xl p-3 text-left transition hover:opacity-90"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}
            >
              <FileText size={15} className="muted shrink-0" />
              <span className="min-w-0 flex-1 text-[12px] leading-relaxed">
                <span className="font-semibold">Reopen your last review</span>
                <span className="muted"> — {scoreOf(lastSaved)}% · {whenLabel(lastSaved.at)}</span>
              </span>
              <ArrowRight size={14} className="muted shrink-0" />
            </button>
          )}
        </div>
      )}

      {result && (
        <div className="space-y-4 animate-fade">
          <div className="card p-4 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <div className="flex items-center gap-5">
                <ScoreRing score={weighted} label={`from ${analysed.length} of ${CRITERIA.length} criteria`} />
                {baseScore !== null && (
                  <div className="text-[12px] leading-relaxed">
                    <div className="muted">Previous score</div>
                    <div className="text-xl font-semibold">{baseScore}%</div>
                    <div className="font-semibold" style={{ color: weighted >= baseScore ? 'var(--good-ink)' : 'var(--warn-ink)' }}>
                      {weighted >= baseScore ? '+' : ''}{weighted - baseScore} pts
                    </div>
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="chip !py-1 !text-[10.5px] uppercase tracking-wider font-bold">
                    {result.source || 'Review'}
                  </span>
                  <span className="chip !py-1 !text-[10.5px] uppercase tracking-wider font-bold">
                    {highCount ? `${highCount} high priority` : 'No blockers'}
                  </span>
                </div>
                <p className="text-[13.5px] leading-relaxed">{result.summary || 'Analysis complete.'}</p>
                {result.overall && (
                  <p className="text-[12.5px] muted leading-relaxed mt-2.5 pl-3"
                     style={{ borderLeft: '2px solid rgb(var(--color-primary))' }}>
                    {result.overall}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 mt-3">
                  <Button onClick={fixIt}>
                    <Wand2 size={15} /> Fix it for me
                  </Button>
                  <Button variant="soft" onClick={() => { setResult(null); setText(''); setCompareBase(lastSaved) }}>
                    <RefreshCw size={15} /> Score something else
                  </Button>
                  <Button variant="ghost" onClick={downloadReport} loading={exporting}>
                    <Download size={15} /> Report
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="card p-4 md:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="font-semibold text-[15px]">Breakdown</h3>
              <span className="text-[11px] muted">weighted out of {analysed.reduce((a, s) => a + weightOf(s.key), 0)} pts</span>
            </div>
            <div className="space-y-3">
              {result.scores.map((s) => {
                const c = CRITERIA.find((x) => x.key === s.key)
                const pct = Math.round((s.score / 100) * 100)
                const color = !s.analyzed ? 'var(--surface-3)' : s.score >= 80 ? '#16a34a' : s.score >= 60 ? '#d97706' : '#dc2626'
                return (
                  <div key={s.key}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 mb-1">
                      <span className="text-[12.5px] font-semibold flex flex-wrap items-center gap-1.5 min-w-0">
                        {c?.label || s.label}
                        <span className="text-[10px] muted font-normal">weight {c?.weight}</span>
                      </span>
                      {s.analyzed ? (
                        <span className="text-[12px] font-semibold tabular-nums" style={{ color }}>{s.score}/100</span>
                      ) : (
                        <span className="text-[11px] muted flex items-center gap-1"><MinusCircle size={11} /> not analysed</span>
                      )}
                    </div>
                    <div
                      className="h-1.5 rounded-full overflow-hidden"
                      style={{ background: 'var(--surface-3)' }}
                      role="progressbar"
                      aria-label={c?.label || s.key}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={s.analyzed ? s.score : 0}
                    >
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${s.analyzed ? pct : 0}%`, background: color }} />
                    </div>
                    {s.note && <p className="text-[11.5px] muted mt-1 leading-relaxed">{s.note}</p>}
                    {c?.basis && <p className="text-[10.5px] muted mt-0.5 opacity-80">Based on: {c.basis}</p>}
                  </div>
                )
              })}
            </div>
            {!!skipped.length && (
              <div className="mt-4 rounded-2xl p-3.5 text-[12px] leading-relaxed flex gap-2.5"
                   style={{ background: 'var(--surface-2)', border: '1px dashed var(--line-strong)' }}>
                <AlertTriangle size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--warn-ink)' }} />
                <span>
                  <strong>{skipped.map((s) => labelOf(s.key)).join(', ')}</strong> could not be
                  checked — {result.kind === 'pdf'
                    ? 'a PDF has no browser, screen sizes or loading speed to measure'
                    : result.kind === 'live'
                      ? 'the page did not give enough evidence for them'
                      : 'text alone does not show layout, breakpoints or runtime speed'}.
                  Those weights are left out of the score instead of being guessed.
                </span>
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="card p-4 md:p-5">
              <h3 className="font-semibold text-[14px] mb-3 flex items-center gap-1.5" style={{ color: 'var(--good-ink)' }}>
                <CheckCircle2 size={15} /> Working well
              </h3>
              <ul className="space-y-2">
                {(result.strengths.length ? result.strengths : ['Not enough signal to call out strengths.']).map((s, i) => (
                  <li key={i} className="text-[12.5px] leading-relaxed flex gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#16a34a' }} />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-4 md:p-5">
              <h3 className="font-semibold text-[14px] mb-3 flex items-center gap-1.5" style={{ color: 'var(--warn-ink)' }}>
                <AlertTriangle size={15} /> Holding it back
              </h3>
              <ul className="space-y-2">
                {(result.weaknesses.length ? result.weaknesses : ['Nothing major found in the text.']).map((s, i) => (
                  <li key={i} className="text-[12.5px] leading-relaxed flex gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#d97706' }} />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {!!orderedSuggestions.length && (
            <div className="card p-4 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h3 className="font-semibold text-[15px]">Prioritised fixes</h3>
                <button
                  onClick={copyFixes}
                  className="text-[11.5px] font-semibold muted inline-flex items-center gap-1.5 transition hover:opacity-70"
                  style={{ minHeight: 28 }}
                >
                  {copied ? <CheckCircle2 size={13} /> : <Copy size={13} />}
                  {copied ? 'Copied' : 'Copy all'}
                </button>
              </div>
              <p className="text-[12px] muted mb-4">Highest impact first. The before/after is written from your own words.</p>
              <div className="space-y-3">
                {orderedSuggestions.map((s, i) => {
                  const pr = s.priority || 'medium'
                  return (
                    <div key={i} className="rounded-2xl p-3.5" style={{ border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
                      <div className="flex items-start gap-2.5">
                        <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full"
                              style={{
                                background: pr === 'low' ? 'var(--surface-3)' : PRIORITY_COLOR[pr] || PRIORITY_COLOR.medium,
                                color: pr === 'low' ? 'var(--ink)' : '#fff',
                              }}>
                          {pr}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold">{s.title}</div>
                          {s.why && <p className="text-[12px] muted leading-relaxed mt-0.5">{s.why}</p>}
                        </div>
                      </div>
                      {(s.before || s.after) && (
                        <div className="grid sm:grid-cols-2 gap-2 mt-2.5">
                          {s.before && (
                            <div className="rounded-xl p-2.5 text-[12px] leading-relaxed" style={{ background: 'var(--surface)' }}>
                              <div className="text-[10px] font-bold uppercase tracking-wider muted mb-1">Before</div>
                              <p dir="auto">{s.before}</p>
                            </div>
                          )}
                          {s.after && (
                            <div className="rounded-xl p-2.5 text-[12px] leading-relaxed" style={{ background: 'rgb(var(--color-primary) / 0.08)' }}>
                              <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'rgb(var(--color-primary))' }}>After</div>
                              <p dir="auto">{s.after}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {!!result.lineEdits?.length && (
            <div className="card p-4 md:p-6">
              <h3 className="font-semibold text-[15px] mb-1">Sentence by sentence</h3>
              <p className="text-[12px] muted mb-4">Your own sentences, rewritten to read stronger — same facts, nothing invented.</p>
              <div className="space-y-3">
                {result.lineEdits.map((e, i) => (
                  <div key={i} className="rounded-2xl p-3.5" style={{ border: '1px solid var(--line)' }}>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <div className="rounded-xl p-2.5 text-[12.5px] leading-relaxed" style={{ background: 'var(--surface-2)' }}>
                        <div className="text-[10px] font-bold uppercase tracking-wider muted mb-1">You wrote</div>
                        <p dir="auto" className="line-through decoration-1 opacity-80">{e.quote}</p>
                      </div>
                      <div className="rounded-xl p-2.5 text-[12.5px] leading-relaxed" style={{ background: 'rgb(var(--color-primary) / 0.08)' }}>
                        <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'rgb(var(--color-primary))' }}>Stronger</div>
                        <p dir="auto">{e.rewrite}</p>
                      </div>
                    </div>
                    {(e.reason || e.principle) && (
                      <p className="text-[11.5px] muted mt-2 leading-relaxed">
                        {e.principle && <span className="chip !text-[10px] !py-0.5 mr-1.5 align-middle">{e.principle}</span>}
                        {e.reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pb-4">
            <Button onClick={fixIt}><Wand2 size={15} /> Apply these fixes to my portfolio</Button>
            <Button variant="ghost" onClick={() => { setResult(null); setText(''); setPdf(null); setCompareBase(lastSaved) }}>
              Score another <ArrowRight size={14} />
            </Button>
            <button onClick={() => setShowAll((v) => !v)} className="text-[12px] muted underline ml-auto">
              {showAll ? 'Hide' : 'Show'} what was analysed
            </button>
          </div>
          {showAll && (
            <pre className="text-[11px] leading-relaxed whitespace-pre-wrap rounded-2xl p-4 mb-6 max-h-72 overflow-y-auto"
                 style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
              {result.text}
            </pre>
          )}
        </div>
      )}
      <FixModal
        open={fixOpen}
        onClose={() => setFixOpen(false)}
        review={result}
        onStartNew={startNewFromReview}
        startingNew={fixing}
      />
    </div>
  )
}

function reportSpec(result, weighted, analysedCount) {
  const sections = [
    {
      type: 'cover',
      title: 'Portfolio review',
      subtitle: result.source || '',
      meta: [
        { label: 'Overall score', value: `${weighted}%` },
        { label: 'Criteria scored', value: `${analysedCount} of ${CRITERIA.length}` },
        { label: 'Reviewed', value: whenLabel(result.at) },
      ],
    },
    { type: 'pageBreak' },
    { type: 'heading', text: 'Summary' },
    { type: 'paragraph', text: result.summary || 'Analysis complete.' },
  ]

  if (result.overall) sections.push({ type: 'callout', text: result.overall })

  sections.push({ type: 'heading', text: 'Score breakdown' })
  sections.push({
    type: 'table',
    columns: [
      { header: 'Criterion', key: 'criterion' },
      { header: 'Score', key: 'score' },
      { header: 'Weight', key: 'weight' },
      { header: 'Note', key: 'note' },
    ],
    rows: (result.scores || []).map((s) => ({
      criterion: labelOf(s.key),
      score: s.analyzed ? `${s.score}/100` : 'not analysed',
      weight: String(weightOf(s.key)),
      note: s.note || '',
    })),
  })

  if (result.strengths?.length) {
    sections.push({ type: 'heading', text: 'Working well' })
    sections.push({ type: 'list', items: result.strengths })
  }
  if (result.weaknesses?.length) {
    sections.push({ type: 'heading', text: 'Holding it back' })
    sections.push({ type: 'list', items: result.weaknesses })
  }
  if (result.suggestions?.length) {
    sections.push({ type: 'heading', text: 'Prioritised fixes' })
    const ordered = [...result.suggestions].sort(
      (a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1),
    )
    for (const s of ordered) {
      const pr = s.priority || 'medium'
      sections.push({
        type: 'badge',
        text: pr.toUpperCase(),
        color: pr === 'low' ? '#64748b' : PRIORITY_COLOR[pr] || PRIORITY_COLOR.medium,
      })
      sections.push({ type: 'paragraph', text: `${s.title}${s.why ? ` — ${s.why}` : ''}` })
      if (s.before) sections.push({ type: 'paragraph', text: `Before: ${s.before}` })
      if (s.after) sections.push({ type: 'paragraph', text: `After: ${s.after}` })
    }
  }
  if (result.lineEdits?.length) {
    sections.push({ type: 'heading', text: 'Sentence by sentence' })
    for (const e of result.lineEdits) {
      sections.push({ type: 'paragraph', text: `You wrote: ${e.quote}` })
      sections.push({ type: 'callout', title: e.principle ? `${e.principle}:` : 'Stronger:', text: e.rewrite })
      if (e.reason) sections.push({ type: 'paragraph', text: e.reason })
    }
  }

  return { title: 'Portfolio review', footer: { pageNumbers: true }, pages: [{ sections }] }
}

function buildPrompt(source, { live = false, shots = 0, pdf = false } = {}) {
  const evidence = live
    ? `The content was captured from the LIVE website${shots ? ` and ${shots === 2 ? 'two screenshots are attached — the first at laptop width (1280px), the second on a phone (390px)' : 'a screenshot is attached'}` : ''}, with the measurements listed. Judge design from the screenshot(s)${shots ? '' : ' (none came through — set design analyzed: false)'}, responsiveness from the phone view and the reflow measurements, accessibility only from what was measured (say it is a partial automated check), performance from the lab Core Web Vitals (say it is one load).`
    : pdf
      ? 'The portfolio is the attached PDF. You can see its pages: judge content AND the visual design of the document (layout, typography, hierarchy, whitespace, contrast). A PDF has no browser: set responsiveness and performance to analyzed: false. Accessibility: only judge what is visible (contrast, font size, reading order) and say it is partial.'
      : 'Only text is available. Set "analyzed": false for design, responsiveness, accessibility and performance unless the text itself contains real evidence (e.g. stated Lighthouse scores).'
  return `You are a senior technical recruiter and a UX/accessibility reviewer scoring a software developer's portfolio. Be specific, fair and strict — the way a hiring manager reads it.

PORTFOLIO:
"""
${source}
"""

EVIDENCE: ${evidence}

Score each criterion 0–100 against these recognised standards. Use the measured numbers when given; never invent a measurement.
- "content": specific, credible evidence over claims (tools, scope, results that are actually stated); no filler, clichés or buzzwords ("passionate", "hard-working"); consistent tense and voice.
- "about": in the first 2–3 lines a reader learns the role, the focus/stack and one proof point. Recruiters skim a first screen in seconds, so the opening has to carry it.
- "projects": each project follows STAR / CAR (context or problem → what they did and with which stack → result). Results should be measurable where the text gives the numbers (Google's "accomplished X, measured by Y, by doing Z"). Links to code or a live demo count.
- "design": Nielsen's usability heuristics (consistency, recognition over recall, aesthetic and minimalist design), clear visual hierarchy, scannable F-pattern layout, sensible whitespace and type scale.
- "readability": plain-language guidance — average sentence about 15–20 words, few sentences over 25 words, Flesch Reading Ease of 60+ for English, short paragraphs, descriptive headings, front-loaded sentences.
- "completeness": name and role, contact (email), GitHub and LinkedIn, projects with links, skills, experience or education, a clear call to action.
- "responsiveness": WCAG 2.2 SC 1.4.10 Reflow (no sideways scrolling at narrow widths), viewport meta tag, readable text and tap targets on a phone.
- "accessibility": WCAG 2.2 level AA — 1.4.3 contrast 4.5:1 (3:1 for large text), 1.1.1 text alternatives, 4.1.2 name/role/value for controls, 3.3.2 labels, 3.1.1 page language, 1.3.1 headings and landmarks.
- "performance": Google Core Web Vitals thresholds — LCP ≤ 2.5s good / > 4s poor, CLS ≤ 0.1 good / > 0.25 poor, FCP ≤ 1.8s good; page weight and request count.

For every score, the note (one sentence) must name the concrete reason AND the standard it comes from, e.g. "LCP 3.4s is above the 2.5s Core Web Vitals target." Set "analyzed": false when the evidence is not there.

Also produce:
- "summary": 2 sentences, direct, no flattery.
- "strengths": up to 5 short bullets, each citing something actually present.
- "weaknesses": up to 5 short bullets, each naming the standard it breaks.
- "suggestions": up to 6 fixes ordered by impact. Each: { "priority": "high"|"medium"|"low", "title": "...", "why": "the reason, citing the standard", "before": "short quote of the current text, if any", "after": "a rewrite using only facts already in the portfolio" }.
- "lineEdits": up to 8 sentence-level rewrites of real sentences from the portfolio — the weakest first. Each: { "quote": "the exact sentence as written", "rewrite": "a stronger version with the SAME facts", "reason": "why it reads better", "principle": "short name, e.g. Active voice, Lead with impact, STAR, Plain language, Cut filler, Specific over vague" }. Keep the original language of each sentence.
- "overall": your overall impression in one sentence.

Never invent employers, metrics, technologies, users or achievements. When a fix needs a number the portfolio does not have, say "add the real number" instead of making one up. Write the review in English, but quote and rewrite the portfolio's sentences in their own language.

Return JSON: { "scores": [ { "key": "...", "score": 0, "analyzed": true, "note": "..." } ], "summary": "", "strengths": [], "weaknesses": [], "suggestions": [], "lineEdits": [], "overall": "" }`
}
