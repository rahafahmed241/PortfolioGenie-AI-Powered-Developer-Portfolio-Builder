import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Bot, Sparkles, X } from 'lucide-react'
import { Spinner } from '../ui'
import { ai } from '../../lib/ai'

const SUGGESTIONS = [
  'Make the header darker',
  'Add a testimonials section',
  'Which layout suits a back-end engineer?',
  'Shorten my bio',
]

const SYSTEM = `You are PortfolioGenie, an assistant embedded in a portfolio builder for software developers.
You can answer questions AND make changes to the draft on the user's screen.

Reply with JSON only, in this exact shape:
{"reply": "<what you say to the user, 1-3 short sentences>", "actions": [ ...zero or more... ]}

Allowed actions:
{"type":"colors","primary":"#hex","accent":"#hex","bg":"#hex"}   - change one or more colours (always 6-digit hex)
{"type":"layout","layout":"spotlight|sidebar|minimal|grid|terminal"}
{"type":"headline","text":"..."}                                  - the professional title line
{"type":"bio","text":"..."}                                       - the About me paragraph
{"type":"addTestimonial","quote":"...","author":"..."}            - only if the user supplies the quote
{"type":"removeTestimonials"}

Rules:
- Only act on what the user asked. Never invent facts about their career, employers, metrics or skills; if a request needs information you do not have, ask for it in "reply" with no actions.
- Keep colours readable: pick a background and a primary that contrast strongly.
- When the user just asks a question, return "actions": [].
- Never output anything outside the JSON object.`

function extractJson(raw) {
  if (!raw) return null
  let text = raw.trim()
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fence) text = fence[1].trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end === -1) return null
  try {
    return JSON.parse(text.slice(start, end + 1))
  } catch {
    return null
  }
}

export default function AssistantPanel({ open, onClose, draft, onActions }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'I can change colours and layout, rewrite your copy, or answer questions about the draft. What should we fix?',
    },
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    if (open) setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60)
  }, [open, messages])

  async function send(textArg) {
    const text = (textArg ?? input).trim()
    if (!text || busy) return
    setInput('')
    setError('')
    const next = [...messages, { role: 'user', content: text }]
    setMessages(next)
    setBusy(true)
    try {
      const context = {
        name: draft.data.name,
        title: draft.data.title,
        specialty: draft.data.specialty,
        level: draft.data.level,
        bio: draft.data.bio,
        skills: draft.data.skills,
        projects: (draft.data.projects || []).slice(0, 6).map((p) => ({ name: p.name, description: p.description })),
        colors: { primary: draft.colors.primary, accent: draft.colors.accent, bg: draft.colors.bg },
        layout: draft.layout,
        testimonials: draft.data.testimonials || [],
      }
      const res = await ai.chat({
        system: `${SYSTEM}\n\nCURRENT DRAFT:\n${JSON.stringify(context)}`,
        // The conversation sent to the AI must open with the person, not the greeting.
        messages: (() => {
          const recent = next.slice(-12).map((m) => ({ role: m.role, content: m.content }))
          while (recent.length && recent[0].role !== 'user') recent.shift()
          return recent
        })(),
      })
      const parsed = extractJson(res.text)
      const reply = parsed?.reply || res.text
      const actions = Array.isArray(parsed?.actions) ? parsed.actions : []
      let applied = 0
      if (actions.length) {
        applied = onActions(actions) || actions.length
      }
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: reply, applied: applied ? actions : null },
      ])
    } catch (e) {
      setError(
        e?.code === 'QUOTA_EXCEEDED'
          ? 'The AI usage limit was reached for now. Wait a minute, then try again.'
          : e?.code === 'PROVIDER_UNAVAILABLE'
            ? 'The AI is very busy right now. Wait a moment, then try again.'
            : `The assistant did not answer. Try again.${e?.status && e?.message ? ` (${e.message})` : ''}`,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={`fixed inset-0 z-40 transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      aria-hidden={!open}
    >
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside
        className={`absolute right-0 top-0 bottom-0 w-full sm:w-[400px] flex flex-col transition-transform duration-300 ${open ? 'translate-x-0' : 'translate-x-full'}`}
        style={{ background: 'var(--surface)', borderLeft: '1px solid var(--line)' }}
      >
        <header className="flex items-center gap-2.5 px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] border-b hairline shrink-0">
          <span className="w-8 h-8 rounded-lg grid place-items-center" style={{ background: 'rgb(var(--color-primary))', color: 'var(--on-primary)' }}>
            <Bot size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold leading-tight">Genie assistant</div>
            <div className="text-[11px] muted">Changes land in the preview, undoable</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 grid place-items-center rounded-full hover:bg-[var(--surface-2)]" aria-label="Close assistant">
            <X size={17} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div
                className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed"
                style={
                  m.role === 'user'
                    ? { background: 'rgb(var(--color-primary))', color: 'var(--on-primary)' }
                    : { background: 'var(--surface-2)' }
                }
              >
                {m.content}
                {!!m.applied?.length && (
                  <div className="mt-2 pt-2 text-[11px] font-semibold flex items-center gap-1" style={{ borderTop: '1px solid var(--line)', opacity: 0.8 }}>
                    <Sparkles size={11} /> {m.applied.length} change{m.applied.length > 1 ? 's' : ''} applied
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex items-center gap-2 text-[12.5px] muted px-1">
              <Spinner size={14} /> Thinking…
            </div>
          )}
          {error && <p className="text-[12px] leading-relaxed" style={{ color: '#b45309' }}>{error}</p>}
          <div ref={endRef} />
        </div>

        <div className="px-3 pb-3 shrink-0">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)} disabled={busy} className="chip whitespace-nowrap hover:opacity-70 disabled:opacity-40">
                {s}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
              rows={1}
              placeholder="Ask, or tell the genie what to change…"
              className="input !rounded-2xl resize-none max-h-28"
            />
            <button
              onClick={() => send()}
              disabled={busy || !input.trim()}
              className="shrink-0 w-11 h-11 rounded-2xl grid place-items-center disabled:opacity-40"
              style={{ background: 'rgb(var(--color-primary))', color: 'var(--on-primary)' }}
              aria-label="Send"
            >
              <ArrowUp size={18} />
            </button>
          </div>
          <div className="h-[env(safe-area-inset-bottom,0px)]" />
        </div>
      </aside>
    </div>
  )
}
