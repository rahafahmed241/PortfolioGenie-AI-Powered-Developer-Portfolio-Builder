import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, Check, RefreshCw, Sparkles, Type } from 'lucide-react'
import { Button, Modal, Spinner } from '../ui'
import { ai } from '../../lib/ai'

const TARGETS = {
  bio: { label: 'About me', words: '70–110' },
  project: { label: 'Project description', words: '35–60' },
  experience: { label: 'Experience line', words: '25–45' },
  title: { label: 'Headline / title', words: '8–16' },
  testimonial: { label: 'Testimonial', words: '20–35' },
}

/**
 * Rewrites one piece of content. Never invents facts — the model is told to use
 * only what is in the source and to report anything it needed and did not get.
 */
export default function EnhanceDialog({ open, onClose, original, kind = 'bio', context, onAccept }) {
  const [loading, setLoading] = useState(false)
  const [improved, setImproved] = useState('')
  const [missing, setMissing] = useState([])
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [draftText, setDraftText] = useState('')
  const target = TARGETS[kind] || TARGETS.bio

  const generate = useCallback(async () => {
    if (!original || !original.trim()) {
      setError('There is nothing here yet. Write a rough version first — even one sentence is enough.')
      return
    }
    setLoading(true)
    setError('')
    setImproved('')
    setMissing([])
    setEditing(false)
    const prompt = `You are a senior technical recruiter who also writes for developers.
Rewrite the text below so it reads professional, concise and engaging, tuned to the person's specialty.

PERSON
Name: ${context?.name || 'unknown'}
Headline: ${context?.title || 'unknown'}
Specialty: ${context?.specialty || 'software'}
Seniority: ${context?.level || 'unspecified'}
Skills: ${(context?.skills || []).join(', ') || 'unspecified'}

WHAT TO REWRITE (${target.label}):
"""
${original}
"""

STRICT RULES
- Never invent employers, clients, dates, metrics, technologies, awards or achievements that are not in the source. If the source has no number, do not add one.
- Do not exaggerate. No "passionate", "rockstar", "ninja", "guru", "cutting-edge".
- Keep it ${target.words} words. Active voice, specific nouns, no filler.
- Write in the same language as the source.

Return JSON: { "improved": "the rewritten text", "missing": ["specific facts you would need to make this stronger, if any"] }
"missing" must be an empty array when nothing is needed.`

    try {
      const { json, text } = await ai.run(prompt, { json: true })
      const next = json?.improved || (typeof text === 'string' ? text.trim() : '')
      if (!next) throw new Error('empty')
      setImproved(next)
      setDraftText(next)
      setMissing(Array.isArray(json?.missing) ? json.missing.slice(0, 4) : [])
    } catch (e) {
      setError(
        e?.code === 'QUOTA_EXCEEDED'
          ? 'The daily AI allowance for this device is used up. It resets tomorrow.'
          : 'The rewrite did not come back. Try again in a moment.',
      )
    } finally {
      setLoading(false)
    }
  }, [original, context, target.label, target.words])

  useEffect(() => {
    if (open && original) generate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, original, kind])

  function accept() {
    const text = editing ? draftText : improved
    if (!text?.trim()) return
    onAccept(text.trim())
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Improve ${target.label.toLowerCase()}`}
      subtitle="Only what you wrote — the genie is not allowed to invent facts."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Keep original</Button>
          <Button onClick={accept} disabled={loading || !improved}>Use this version</Button>
        </>
      }
    >
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Type size={14} className="muted" />
            <span className="text-[11px] font-bold uppercase tracking-wider muted">Your original</span>
          </div>
          <div className="rounded-2xl p-3.5 text-[13.5px] leading-relaxed whitespace-pre-wrap min-h-[130px]"
               style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
            {original?.trim() || <span className="muted italic">Nothing written yet.</span>}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Sparkles size={14} style={{ color: 'rgb(var(--color-primary))' }} />
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'rgb(var(--color-primary))' }}>
                Genie version
              </span>
            </div>
            {improved && !loading && (
              <button onClick={generate} className="text-[11.5px] font-semibold inline-flex items-center gap-1 muted hover:opacity-70">
                <RefreshCw size={12} /> Regenerate
              </button>
            )}
          </div>
          <div className="rounded-2xl p-3.5 min-h-[130px] text-[13.5px] leading-relaxed"
               style={{ background: 'rgb(var(--color-primary) / 0.06)', border: '1px solid rgb(var(--color-primary) / 0.22)' }}>
            {loading && (
              <div className="flex items-center gap-2.5 muted text-[13px] py-6 justify-center">
                <Spinner /> Writing…
              </div>
            )}
            {!loading && error && (
              <div className="flex items-start gap-2 text-[13px]" style={{ color: '#b45309' }}>
                <AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
              </div>
            )}
            {!loading && !error && editing && (
              <textarea
                className="input !text-[13.5px] !leading-relaxed min-h-[130px]"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
              />
            )}
            {!loading && !error && !editing && improved && (
              <p className="whitespace-pre-wrap">{improved}</p>
            )}
            {!loading && !error && !improved && <span className="muted text-[13px]">—</span>}
          </div>
        </div>
      </div>

      {!!missing.length && !loading && (
        <div className="mt-4 rounded-2xl p-3.5 text-[12.5px] leading-relaxed"
             style={{ background: 'var(--surface-2)', border: '1px dashed var(--line-strong)' }}>
          <div className="font-semibold mb-1.5 flex items-center gap-1.5">
            <AlertCircle size={13} /> To make this stronger, add:
          </div>
          <ul className="list-disc pl-4 space-y-1 muted">
            {missing.map((m, i) => <li key={i}>{m}</li>)}
          </ul>
          <button className="mt-2 text-[12px] font-semibold inline-flex items-center gap-1" style={{ color: 'rgb(var(--color-primary))' }} onClick={onClose}>
            Close and add it <ArrowRight size={12} />
          </button>
        </div>
      )}

      {improved && !loading && !error && (
        <button
          onClick={() => setEditing((v) => !v)}
          className="mt-4 text-[12.5px] font-semibold inline-flex items-center gap-1.5 muted hover:opacity-70"
        >
          {editing ? <><Check size={13} /> Done editing</> : 'Edit the genie version before accepting'}
        </button>
      )}
    </Modal>
  )
}
