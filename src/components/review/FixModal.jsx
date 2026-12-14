import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, Lightbulb, Palette, PenLine, Plus, Sparkles, Wand2 } from 'lucide-react'
import { Button, Modal, Skeleton, Spinner, useToast } from '../ui'
import { ai } from '../../lib/ai'
import { db } from '../../lib/db'
import { auth } from '../../lib/auth'
import PortfolioPreview, { PreviewFrame } from '../PortfolioPreview'
import { PENDING_FIX_KEY, buildFixPrompt, designOptions, normalizeChanges, normalizeDesign } from '../../lib/reviewFixes'

function when(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  } catch {
    return ''
  }
}

function Value({ value }) {
  if (Array.isArray(value)) {
    return (
      <span className="flex flex-wrap gap-1">
        {value.length ? value.map((v, i) => <span key={i} className="chip !text-[10.5px] !py-0.5">{v}</span>) : <em className="muted">empty</em>}
      </span>
    )
  }
  return value ? <span className="whitespace-pre-wrap">{value}</span> : <em className="muted">empty</em>
}

/**
 * Fix it for me: pick one of your portfolios, see the AI's concrete edits for it,
 * keep the ones you like, and open that portfolio in the builder with them applied.
 * With no portfolio yet (or by choice), the review's text starts a new one instead.
 */
export default function FixModal({ open, onClose, review, onStartNew, startingNew }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [step, setStep] = useState('pick')
  const [portfolios, setPortfolios] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [matched, setMatched] = useState(null)
  const [result, setResult] = useState(null)
  const [chosen, setChosen] = useState(new Set())
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setStep('pick')
    setResult(null)
    setError('')
    let alive = true
    ;(async () => {
      const rows = await db.select('portfolios', {}, { order: '-updatedAt', limit: 50 }).catch(() => [])
      let match = null
      // Reviewing your own PortfolioGenie link? Pick that portfolio for you.
      if (review?.ownSlug) {
        const g = await db.getShared('gallery', review.ownSlug).catch(() => null)
        const me = auth.getCurrentUser()
        if (g && g.portfolioId && me && (g.ownerId === me.id || g._createdBy === me.id)) match = g.portfolioId
      }
      if (!alive) return
      setPortfolios(rows)
      setMatched(match && rows.some((r) => r.id === match) ? match : null)
      setSelectedId((match && rows.some((r) => r.id === match) ? match : rows[0]?.id) || null)
    })()
    return () => { alive = false }
  }, [open, review])

  const selected = useMemo(() => (portfolios || []).find((p) => p.id === selectedId), [portfolios, selectedId])

  async function suggest() {
    if (!selected) return
    setStep('thinking')
    setError('')
    try {
      const { json } = await ai.run(buildFixPrompt(selected.data || {}, review, designOptions(selected)), { json: true })
      const norm = normalizeChanges(json, selected.data || {})
      norm.design = normalizeDesign(json, selected)
      setResult(norm)
      setChosen(new Set([...norm.changes, ...norm.design].map((c) => c.id)))
      setStep('changes')
    } catch (e) {
      setError(e?.code === 'QUOTA_EXCEEDED' ? 'The AI limit was reached for now — try again in a minute.' : 'The suggestions did not come back. Try again.')
      setStep('pick')
    }
  }

  function apply() {
    const changes = result.changes.filter((c) => chosen.has(c.id))
    const layout = result.design.find((d) => d.kind === 'layout' && chosen.has(d.id))
    const palette = result.design.find((d) => d.kind === 'palette' && chosen.has(d.id))
    try {
      localStorage.setItem(PENDING_FIX_KEY, JSON.stringify({
        portfolioId: selected.id,
        changes: changes.map(({ target, after }) => ({ target, after })),
        design: { ...(layout ? { layout: layout.after } : {}), ...(palette ? { colors: palette.after } : {}) },
        tips: result.tips,
        at: new Date().toISOString(),
      }))
    } catch { /* storage full: open it anyway */ }
    onClose()
    navigate(`/build/${selected.id}?fix=1`)
    if (!changes.length && !layout && !palette) toast('Opened in the builder — no changes were applied', 'success')
  }

  function toggle(id) {
    setChosen((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  const nameOf = (p) => p?.data?.name || 'Untitled portfolio'

  let content = null
  let footer = null

  if (step === 'pick') {
    content = portfolios === null ? (
      <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-16" />)}</div>
    ) : portfolios.length === 0 ? (
      <div className="text-center py-4">
        <p className="text-[13.5px] mb-1 font-semibold">You don’t have a portfolio here yet</p>
        <p className="text-[12.5px] muted mb-4">Start one from what was reviewed — every line stays editable.</p>
        <Button onClick={onStartNew} loading={startingNew}><Plus size={15} /> Start a portfolio from this review</Button>
      </div>
    ) : (
      <div className="space-y-2">
        <p className="text-[12.5px] muted mb-1">Which portfolio should the improvements go into?</p>
        {portfolios.map((p) => {
          const on = p.id === selectedId
          return (
            <button
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className="w-full flex items-center gap-3 rounded-2xl p-3 text-left transition"
              style={{
                border: `1.5px solid ${on ? 'rgb(var(--color-primary))' : 'var(--line)'}`,
                background: on ? 'rgb(var(--color-primary) / 0.06)' : 'var(--surface)',
              }}
            >
              <span
                className="w-5 h-5 rounded-full grid place-items-center shrink-0"
                style={{ border: `1.5px solid ${on ? 'rgb(var(--color-primary))' : 'var(--line-strong)'}`, background: on ? 'rgb(var(--color-primary))' : 'transparent' }}
              >
                {on && <Check size={12} color="#fff" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold truncate">{nameOf(p)}</span>
                <span className="block text-[11.5px] muted truncate">
                  {p.data?.title || '—'} · edited {when(p.updatedAt)}{p.published ? ' · published' : ''}
                </span>
              </span>
              {matched === p.id && <span className="chip !text-[10px] shrink-0">The one you reviewed</span>}
            </button>
          )
        })}
        {error && <p className="text-[12.5px] pt-1" style={{ color: 'var(--warn-ink)' }}>{error}</p>}
      </div>
    )
    footer = portfolios && portfolios.length > 0 ? (
      <>
        {review?.text && (
          <Button variant="ghost" onClick={onStartNew} loading={startingNew} className="mr-auto">
            <Plus size={14} /> New portfolio instead
          </Button>
        )}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={suggest} disabled={!selected}><Sparkles size={15} /> Suggest changes</Button>
      </>
    ) : (
      <Button variant="ghost" onClick={onClose}>Close</Button>
    )
  }

  if (step === 'thinking') {
    content = (
      <div className="py-10 text-center">
        <Spinner size={22} />
        <p className="text-[13.5px] font-semibold mt-3">Reading “{nameOf(selected)}” against your review…</p>
        <p className="text-[12px] muted mt-1">Only facts already in your portfolio are used.</p>
      </div>
    )
    footer = <Button variant="ghost" disabled>Working…</Button>
  }

  if (step === 'changes' && result) {
    const all = [...result.changes, ...result.design]
    const n = all.filter((c) => chosen.has(c.id)).length
    const Tick = ({ c, children }) => {
      const on = chosen.has(c.id)
      return (
        <label
          className="block rounded-2xl p-3.5 cursor-pointer transition"
          style={{ border: `1.5px solid ${on ? 'rgb(var(--color-primary))' : 'var(--line)'}`, opacity: on ? 1 : 0.7 }}
        >
          <div className="flex items-start gap-2.5">
            <input type="checkbox" className="mt-1 accent-[rgb(var(--color-primary))] w-4 h-4 shrink-0" checked={on} onChange={() => toggle(c.id)} />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold">{c.label}</p>
              {c.why && <p className="text-[12px] muted mt-0.5">{c.why}</p>}
              {children}
            </div>
          </div>
        </label>
      )
    }
    const previewOf = (layout, colors) => (
      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--line)' }}>
        <PreviewFrame style={{ height: 150 }}>
          <PortfolioPreview data={selected?.data || {}} layout={layout} colors={{ ...(selected?.colors || {}), ...colors }} logo={selected?.logo} />
        </PreviewFrame>
      </div>
    )
    content = (
      <div className="space-y-3">
        {all.length === 0 ? (
          <div className="rounded-2xl p-4 text-[13px]" style={{ background: 'var(--surface-2)' }}>
            Nothing to change automatically — what is left needs facts only you have. See the tips below.
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12.5px] muted">Tick what to apply. Everything stays editable, and Undo puts it back.</p>
            <button
              className="text-[12px] font-semibold underline underline-offset-2 shrink-0"
              onClick={() => setChosen(n === all.length ? new Set() : new Set(all.map((c) => c.id)))}
            >
              {n === all.length ? 'Untick all' : 'Tick all'}
            </button>
          </div>
        )}

        {result.design.length > 0 && (
          <>
            <p className="text-[11px] font-bold uppercase tracking-wider muted flex items-center gap-1.5 pt-1"><Palette size={13} /> Design</p>
            {result.design.map((c) => (
              <Tick key={c.id} c={c}>
                <div className="grid sm:grid-cols-2 gap-2 mt-2.5">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider muted mb-1">
                      Now{c.kind === 'palette' && c.contrastBefore ? ` · text ${c.contrastBefore}:1` : ''}
                    </div>
                    {c.kind === 'layout' ? previewOf(c.before, {}) : previewOf(selected?.layout, c.before)}
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'rgb(var(--color-primary))' }}>
                      Suggested{c.kind === 'palette' && c.contrastAfter ? ` · text ${c.contrastAfter}:1 ✓ WCAG AA` : ''}
                    </div>
                    {c.kind === 'layout' ? previewOf(c.after, {}) : previewOf(selected?.layout, c.after)}
                  </div>
                </div>
              </Tick>
            ))}
          </>
        )}

        {result.changes.length > 0 && (
          <>
            <p className="text-[11px] font-bold uppercase tracking-wider muted flex items-center gap-1.5 pt-1"><PenLine size={13} /> Content</p>
            {result.changes.map((c) => (
              <Tick key={c.id} c={c}>
                <div className="grid sm:grid-cols-2 gap-2 mt-2.5">
                  <div className="rounded-xl p-2.5 text-[12px] leading-relaxed" style={{ background: 'var(--surface-2)' }} dir="auto">
                    <div className="text-[10px] font-bold uppercase tracking-wider muted mb-1">Now</div>
                    <Value value={c.before} />
                  </div>
                  <div className="rounded-xl p-2.5 text-[12px] leading-relaxed" style={{ background: 'rgb(var(--color-primary) / 0.08)' }} dir="auto">
                    <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'rgb(var(--color-primary))' }}>Suggested</div>
                    <Value value={c.after} />
                  </div>
                </div>
              </Tick>
            ))}
          </>
        )}

        {result.tips.length > 0 && (
          <div className="rounded-2xl p-3.5" style={{ background: 'var(--surface-2)', border: '1px dashed var(--line-strong)' }}>
            <p className="text-[12.5px] font-semibold flex items-center gap-1.5 mb-1.5"><Lightbulb size={14} /> Only you can add these</p>
            <ul className="text-[12.5px] leading-relaxed list-disc pl-5 space-y-0.5">
              {result.tips.map((t, i) => <li key={i} dir="auto">{t}</li>)}
            </ul>
          </div>
        )}
      </div>
    )
    footer = (
      <>
        <Button variant="ghost" onClick={() => setStep('pick')} className="mr-auto"><ArrowLeft size={14} /> Back</Button>
        <Button onClick={apply}>
          <Wand2 size={15} /> {n ? `Apply ${n} change${n === 1 ? '' : 's'} & open` : 'Open in the builder'}
        </Button>
      </>
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Fix it for me"
      subtitle={step === 'changes' ? `Suggested edits for “${nameOf(selected)}”` : 'Improve a portfolio you already have, using this review.'}
      footer={footer}
    >
      {content}
    </Modal>
  )
}
