import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Inbox, Mail, Send } from 'lucide-react'
import { Button, Empty, Skeleton, useToast } from './ui'
import { auth } from '../lib/auth'
import {
  formatStamp, groupConversations, markConversationRead, replyToConversation, shrink,
} from '../hooks/threads'
/**
 * Conversations for whoever is signed in — the owner of a portfolio and the
 * person who contacted them see the same component, each from their own copies.
 *
 * @param {{ rows: object[], loading: boolean }} props
 */
export default function MessagesPanel({ rows, loading }) {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [activeId, setActiveId] = useState(params.get('thread') || '')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState('')
  const [newIds, setNewIds] = useState(() => new Set())
  const markedRef = useRef(new Set())
  const composerRef = useRef(null)
  const conversations = useMemo(() => groupConversations(rows), [rows])
  const active = conversations.find((c) => c.id === activeId) || null
  const totalUnread = conversations.reduce((n, c) => n + c.unread, 0)

  // Opening a conversation: remember which messages were new, so the "New"
  // marks stay visible for this viewing even after they are marked read.
  const convRef = useRef(conversations)
  convRef.current = conversations
  useEffect(() => {
    const convo = convRef.current.find((c) => c.id === activeId)
    if (!convo) { setNewIds(new Set()); return }
    setNewIds(new Set(convo.messages.filter((m) => !m.authorIsMe && !m.read).map((m) => m.id)))
  }, [activeId])

  // Mark them read — and any that arrive while the conversation is open.
  useEffect(() => {
    if (!active || !active.unread) return
    const fresh = active.messages.filter((m) => !m.authorIsMe && !m.read && !markedRef.current.has(m.id))
    if (!fresh.length) return
    for (const m of fresh) markedRef.current.add(m.id)
    markConversationRead(fresh).catch(() => {
      for (const m of fresh) markedRef.current.delete(m.id)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, active])

  // A deep link that arrives while this panel is already open.
  useEffect(() => {
    const fromUrl = params.get('thread') || ''
    if (fromUrl && fromUrl !== activeId) setActiveId(fromUrl)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  // Keep the deep link in step with the open conversation.
  useEffect(() => {
    const current = params.get('thread') || ''
    if ((activeId || '') === current) return
    const next = new URLSearchParams(params)
    if (activeId) next.set('thread', activeId)
    else next.delete('thread')
    setParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId])

  async function send() {
    const text = draft.trim()
    if (!text || !active) return
    setSending(true)
    setNotice('')
    try {
      const me = auth.getCurrentUser()
      const { emailError } = await replyToConversation(active, text, {
        name: me?.displayName || '',
        email: me?.email || '',
      })
      setDraft('')
      if (emailError) {
        setNotice('Your message is saved. The email notification could not be sent — they will still see it in their dashboard.')
      }
      toast('Reply sent', 'success')
    } catch (err) {
      setNotice((err && (err.say || err.message)) || 'That did not send. Please try again.')
    } finally {
      setSending(false)
    }
  }

  if (loading && !(rows || []).length) {
    return (
      <div className="grid md:grid-cols-[280px_1fr] gap-4">
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        <Skeleton className="h-72 hidden md:block" />
      </div>
    )
  }

  if (!conversations.length) {
    return (
      <Empty
        icon={Inbox}
        title="No conversations yet"
        body="Messages from the Contact button on your portfolio land here — and in your inbox. Open one to reply, and your reply reaches the other person here and by email."
      />
    )
  }

  const toolbar = totalUnread > 0 ? (
    <span className="chip !text-[10.5px]" style={{ background: 'rgb(var(--color-primary) / 0.12)', borderColor: 'transparent', color: 'rgb(var(--color-primary))' }}>
      {totalUnread} unread
    </span>
  ) : null

  return (
    <div className="grid md:grid-cols-[minmax(240px,300px)_1fr] gap-4 md:gap-5 items-start">
      {/* Conversation list */}
      <div className={`${active ? 'hidden md:block' : 'block'} min-w-0`}>
        <div className="flex items-center justify-between gap-2 mb-2 px-1">
          <h3 className="text-[12px] font-bold uppercase tracking-wider muted">Conversations · {conversations.length}</h3>
          {toolbar}
        </div>
        <ul className="space-y-1.5">
          {conversations.map((c) => {
            const on = c.id === activeId
            return (
              <li key={c.id}>
                <button
                  onClick={() => { setActiveId(c.id); setDraft(''); setNotice('') }}
                  className="w-full text-left rounded-xl px-3 py-2.5 transition hover:bg-[var(--surface-2)]"
                  style={{
                    background: on ? 'var(--surface-2)' : 'var(--surface)',
                    border: `1px solid ${on ? 'rgb(var(--color-primary) / 0.45)' : 'var(--line)'}`,
                  }}
                  aria-current={on ? 'true' : undefined}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[13px] font-semibold truncate flex-1">{c.counterpartName}</span>
                    {c.unread > 0 && (
                      <span
                        className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full grid place-items-center text-[10px] font-bold"
                        style={{ background: 'rgb(var(--color-primary))', color: 'var(--on-primary)' }}
                        aria-label={`${c.unread} unread`}
                      >
                        {c.unread > 9 ? '9+' : c.unread}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] muted truncate mt-0.5">
                    {c.portfolioName ? `About ${c.portfolioName}` : 'Portfolio message'}
                    {c.oneWay ? ' · one-way' : ''}
                  </div>
                  <p className={`text-[11.5px] mt-1 truncate ${c.unread > 0 ? 'font-medium' : 'muted'}`}>
                    {c.lastMessage ? `${c.lastMessage.authorIsMe ? 'You: ' : ''}${shrink(c.lastMessage.body, 60)}` : ''}
                  </p>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {/* Conversation */}
      <div className={`${active ? 'block' : 'hidden md:block'} min-w-0`}>
        {!active ? (
          <div className="card p-8 text-center muted text-[13px]">Choose a conversation to read and reply.</div>
        ) : (
          <div className="card overflow-hidden flex flex-col">
            <div className="shrink-0 px-4 py-3 border-b hairline flex items-start gap-2">
              <button
                onClick={() => setActiveId('')}
                className="md:hidden w-9 h-9 -ml-1 shrink-0 grid place-items-center rounded-full hover:bg-[var(--surface-2)]"
                aria-label="Back to conversations"
              >
                <ArrowLeft size={17} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold truncate">{active.counterpartName}</div>
                <div className="text-[11.5px] muted truncate">
                  {active.portfolioName ? `About ${active.portfolioName}` : 'Portfolio message'}
                  {active.counterpartEmail ? ` · ${active.counterpartEmail}` : ''}
                </div>
              </div>
            </div>

            {active.oneWay && (
              <div className="px-4 py-2 text-[11.5px] leading-relaxed border-b hairline" style={{ background: 'var(--surface-2)' }}>
                This person has no PortfolioGenie account, so their side of the conversation lives in email only. Your
                replies are saved here and emailed to them.
              </div>
            )}

            <div className="px-4 py-4 space-y-3 max-h-[52vh] overflow-y-auto">
              {active.messages.map((m, i) => {
                const isNew = newIds.has(m.id)
                const prev = active.messages[i - 1]
                const showDivider = isNew && (!prev || !newIds.has(prev.id))
                return (
                  <div key={m.id}>
                    {showDivider && (
                      <div className="flex items-center gap-2 my-3">
                        <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
                        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'rgb(var(--color-primary))' }}>New</span>
                        <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
                      </div>
                    )}
                    <div className={`flex ${m.authorIsMe ? 'justify-end' : 'justify-start'}`}>
                      <div className="max-w-[85%] min-w-0">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span className="text-[11px] font-semibold">{m.authorIsMe ? 'You' : m.authorName}</span>
                          <span className="text-[10.5px] muted">{formatStamp(m.createdAt)}</span>
                          {isNew && (
                            <span className="text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full"
                              style={{ background: 'rgb(var(--color-primary) / 0.14)', color: 'rgb(var(--color-primary))' }}>
                              New
                            </span>
                          )}
                        </div>
                        <div
                          className="rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words"
                          style={m.authorIsMe
                            ? { background: 'rgb(var(--color-primary))', color: 'var(--on-primary)', borderTopRightRadius: 6 }
                            : { background: 'var(--surface-2)', borderTopLeftRadius: 6 }}
                        >
                          {m.body}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="shrink-0 border-t hairline p-3">
              {active.legacy ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <p className="text-[11.5px] muted leading-relaxed flex-1">
                    This message predates conversations, so it has no linked account to reply into.
                    {active.counterpartEmail ? ' Answer it by email instead.' : ' No email address was left.'}
                  </p>
                  {active.counterpartEmail && (
                    <a
                      className="btn btn-ghost !min-h-[38px] text-[12.5px]"
                      href={`mailto:${active.counterpartEmail}?subject=${encodeURIComponent(`Re: your message about ${active.portfolioName || 'my portfolio'}`)}`}
                    >
                      <Mail size={14} /> Reply by email
                    </a>
                  )}
                </div>
              ) : (
                <>
                  <textarea
                    ref={composerRef}
                    className="input min-h-[74px] leading-relaxed"
                    placeholder={`Reply to ${active.counterpartName}…`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <div className="flex items-center justify-between gap-3 mt-2">
                    <span className="text-[10.5px] muted leading-snug">
                      {active.counterpartEmail ? 'They get this by email too.' : 'They will see this in their dashboard.'}
                    </span>
                    <Button onClick={send} loading={sending} disabled={!draft.trim()} className="!min-h-[40px]">
                      <Send size={14} /> Send
                    </Button>
                  </div>
                  {notice && <p className="text-[11.5px] mt-2" style={{ color: 'var(--bad-ink)' }} role="status">{notice}</p>}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
