import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, CheckCircle2, ClipboardPaste, Copy, Download, FileText, Link2,
  MinusCircle, RefreshCw, ScanSearch, Upload, Wand2,
} from 'lucide-react'
import { Button, Field, ScoreRing, SectionHead, Segmented, Spinner, useToast } from '../components/ui'
import { ai } from '../lib/ai'
import { storage } from '../lib/storage'
import { docs } from '../lib/docs'
import { download } from '../lib/download'
import { auth } from '../lib/auth'
import { useRequireAuth } from '../hooks/useRequireAuth'

const CRITERIA = [
  { key: 'content', label: 'Content quality', weight: 18, hint: 'Specific, credible, free of filler' },
  { key: 'about', label: 'About me', weight: 14, hint: 'Who you are, what you build, why' },
  { key: 'projects', label: 'Project presentation', weight: 18, hint: 'Problem, stack, outcome' },
  { key: 'design', label: 'Design & visual hierarchy', weight: 12, hint: 'Needs the rendered page' },
  { key: 'readability', label: 'Readability', weight: 10, hint: 'Sentence length, scanning, structure' },
  { key: 'completeness', label: 'Completeness', weight: 10, hint: 'Contact info, links, gaps' },
  { key: 'responsiveness', label: 'Responsiveness', weight: 6, hint: 'Needs the live page on devices' },
  { key: 'accessibility', label: 'Accessibility', weight: 6, hint: 'Needs the markup and DOM' },
  { key: 'performance', label: 'Performance', weight: 6, hint: 'Needs the live page to measure' },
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

export default function Review() {
  const navigate = useNavigate()
  const toast = useToast()
  const requireAuth = useRequireAuth()
  const [mode, setMode] = useState('text')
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
    if (mode === 'pdf') {
      if (!pdf) return setError('Choose a PDF first.')
    } else if (!text.trim()) {
      return setError(mode === 'url' ? 'Paste the page text first — see the note above the box.' : 'Paste your portfolio text first.')
    }

    setBusy(true)
    try {
      let res
      if (mode === 'pdf') {
        setStage('Uploading your PDF…')
        const up = await storage.upload(pdf, pdf.name)
        pdfUrl = up.url
        setStage('Reading and scoring…')
        res = await ai.run(buildPrompt('the attached portfolio PDF'), { pdfs: [pdfUrl], json: true })
      } else {
        setStage('Scoring your content…')
        res = await ai.run(buildPrompt(sourceText.slice(0, 14000)), { json: true })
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
        scores: normalised,
        summary: json.summary || '',
        strengths: Array.isArray(json.strengths) ? json.strengths.slice(0, 6) : [],
        weaknesses: Array.isArray(json.weaknesses) ? json.weaknesses.slice(0, 6) : [],
        suggestions: Array.isArray(json.suggestions) ? json.suggestions.slice(0, 6) : [],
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
          ? 'The daily AI allowance for this device is used up. It resets tomorrow.'
          : 'The analysis did not come back. Try again, or paste a shorter excerpt.',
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

  async function fixIt() {
    if (!result) return
    // Fix It For Me writes into the builder, so it needs an account first. The
    // review itself is parked across the round trip, not thrown away.
    if (!auth.isAuthenticated()) {
      try { sessionStorage.setItem(REVIEW_KEEP, JSON.stringify(result)) } catch {}
      toast('Create an account to import these improvements — your review is kept.', 'error')
      requireAuth('/review')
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
      toast('Content imported — review every line before publishing', 'success')
      navigate('/build?fix=1')
    } catch (e) {
      toast(
        e?.code === 'QUOTA_EXCEEDED' ? 'No AI credits left for today.' : 'That import failed. Try again in a moment.',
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
        body="Upload a PDF or paste your page text. Only what can genuinely be checked is scored — the rest is marked as not analysed instead of guessed."
      />

      {!result && (
        <div className="card p-4 md:p-6">
          <Segmented
            value={mode}
            onChange={changeMode}
            options={[
              { value: 'text', label: 'Paste text' },
              { value: 'pdf', label: 'Upload PDF' },
              { value: 'url', label: 'Website link' },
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
                <Field label="Portfolio URL">
                  <div className="relative">
                    <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 muted" />
                    <input
                      className="input !pl-9"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://yoursite.dev"
                      inputMode="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                    />
                  </div>
                </Field>
                <div className="mt-3 rounded-2xl p-3.5 text-[12.5px] leading-relaxed flex gap-2.5"
                     style={{ background: 'var(--surface-2)', border: '1px dashed var(--line-strong)' }}>
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--warn-ink)' }} />
                  <span>
                    A live site cannot be opened automatically from here, so nothing would actually be reviewed if we
                    pretended to score it. Open the link, press <strong>Ctrl/Cmd + A</strong> then <strong>Ctrl/Cmd + C</strong>,
                    and paste the page into the box below — that is exactly what gets analysed.
                  </span>
                </div>
                <Field label="Page text" className="mt-3">
                  <textarea
                    className="input min-h-[180px] leading-relaxed text-[13px]"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Paste the page content here…"
                  />
                </Field>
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
            One AI credit per analysis. The text you submit is only used for this score.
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
                  <Button onClick={fixIt} loading={fixing}>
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
                  checked — {mode === 'pdf' ? 'a PDF gives us text, not the rendered layout or the browser' : 'text alone does not show layout, breakpoints or runtime speed'}.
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
                              {s.before}
                            </div>
                          )}
                          {s.after && (
                            <div className="rounded-xl p-2.5 text-[12px] leading-relaxed" style={{ background: 'rgb(var(--color-primary) / 0.08)' }}>
                              <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'rgb(var(--color-primary))' }}>After</div>
                              {s.after}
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

          <div className="flex flex-wrap items-center gap-2 pb-4">
            <Button onClick={fixIt} loading={fixing}><Wand2 size={15} /> Import into the builder</Button>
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

  return { title: 'Portfolio review', footer: { pageNumbers: true }, pages: [{ sections }] }
}

function buildPrompt(source) {
  return `You are reviewing a software developer's portfolio the way a hiring manager would.

PORTFOLIO CONTENT:
"""
${source}
"""

Score each of these nine criteria from 0 to 100. Set "analyzed": false for any criterion that cannot be judged from TEXT ALONE — do not guess a score for it. (Design/visual hierarchy, responsiveness, accessibility and performance generally cannot be judged from text; only mark them analyzed if the evidence is genuinely there in the text, e.g. explicit Lighthouse scores or described responsive behaviour.)

- "content": specificity and credibility of the writing overall; filler and buzzwords cost points
- "about": the About Me section — who they are, what they build, evidence
- "projects": how projects are presented — problem, stack, outcome, links
- "design": visual hierarchy and layout quality
- "readability": sentence length, scanning, structure, headings
- "completeness": contact info, links, gaps, missing sections
- "responsiveness": evidence the layout adapts across devices
- "accessibility": evidence of semantics, contrast, keyboard support
- "performance": evidence of real performance figures

Also produce:
- "summary": 2 sentences, direct, no flattery.
- "strengths": up to 5 short bullets, each citing something actually present.
- "weaknesses": up to 5 short bullets.
- "suggestions": up to 5 fixes, ordered by impact. Each: { "priority": "high"|"medium"|"low", "title": "...", "why": "...", "before": "a short quote or paraphrase of the current text", "after": "a rewrite that uses only facts already in the portfolio" }.
- "overall": your own overall impression in one sentence.

Never invent employers, metrics, technologies or achievements. If the portfolio is too thin to judge something, say so in the note instead of filling it in.

Return JSON: { "scores": [ { "key": "...", "score": 0, "analyzed": true, "note": "one sentence" } ], "summary": "", "strengths": [], "weaknesses": [], "suggestions": [], "overall": "" }`
}
