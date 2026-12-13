import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Github, Mail, Send, Sparkles } from 'lucide-react'
import PortfolioPreview from '../components/PortfolioPreview'
import { Button, Field, Modal, Spinner, useToast } from '../components/ui'
import { db } from '../lib/db'
import { http } from '../lib/http'
import { auth } from '../lib/auth'
import { newConversationId, sendMessage } from '../hooks/threads'
import { readableOn } from '../components/ui'

export default function PublicPortfolio() {
  const { slug } = useParams()
  const toast = useToast()
  const [row, setRow] = useState(null)
  const [loading, setLoading] = useState(true)
  const [missing, setMissing] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [activity, setActivity] = useState(null)

  useEffect(() => {
    let alive = true
    async function load() {
      setLoading(true)
      try {
        let found = await db.getShared('gallery', slug).catch(() => null)
        if (!found) {
          const rows = await db.selectShared('gallery', { slug }, { limit: 1 }).catch(() => [])
          found = rows?.[0] || null
        }
        if (!alive) return
        if (!found) setMissing(true)
        setRow(found)
      } catch {
        if (alive) setMissing(true)
      } finally {
        if (alive) setLoading(false)
      }
    }
    if (slug) load()
    return () => { alive = false }
  }, [slug])

  useEffect(() => {
    if (!row || row.webType !== 'dynamic' || !row.githubUser) return
    let alive = true
    http
      .getJSON(`https://api.github.com/users/${encodeURIComponent(row.githubUser)}/events/public?per_page=6`)
      .then((events) => {
        if (!alive || !Array.isArray(events)) return
        setActivity(
          events.filter((e) => e.type).slice(0, 4).map((e) => ({
            type: e.type.replace(/Event$/, '').replace(/([A-Z])/g, ' $1').trim(),
            repo: e.repo?.name || '',
            at: e.created_at,
          })),
        )
      })
      .catch(() => {})
    return () => { alive = false }
  }, [row])

  if (loading) {
    return (
      <div className="h-full grid place-items-center">
        <div className="flex items-center gap-2.5 muted text-sm"><Spinner /> Opening portfolio…</div>
      </div>
    )
  }

  if (missing || !row) {
    return (
      <div className="min-h-full grid place-items-center px-5 py-20">
        <div className="text-center max-w-sm">
          <div className="w-14 h-14 rounded-2xl grid place-items-center mx-auto mb-4" style={{ background: 'var(--surface-2)' }}>
            <Sparkles size={24} className="muted" />
          </div>
          <h1 className="text-xl font-semibold mb-2">This portfolio isn’t available</h1>
          <p className="text-[13px] muted leading-relaxed mb-5">
            The link may have been removed by its owner, or it was never published.
          </p>
          <Link to="/explore" className="btn btn-primary inline-flex">Browse the gallery</Link>
        </div>
      </div>
    )
  }

  if (row.external) {
    const target = row.url || row.pdfUrl
    return (
      <div className="min-h-full grid place-items-center px-5 py-20">
        <div className="text-center max-w-sm">
          <h1 className="text-xl font-semibold mb-1">{row.name}</h1>
          <p className="text-[13px] muted mb-5">{row.title}</p>
          <Button onClick={() => window.open(target, '_blank')}>Open the portfolio</Button>
        </div>
      </div>
    )
  }

  const ink = readableOn(row.colors?.bg || '#ffffff')

  return (
    <div className="min-h-full flex flex-col" style={{ background: row.colors?.bg || '#fff' }}>
      <div
        className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 md:px-6 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top,0px))]"
        style={{ background: row.colors?.bg || '#fff', borderBottom: `1px solid ${ink === '#ffffff' ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.08)'}`, color: ink }}
      >
        <Link to="/" className="flex items-center gap-1.5 text-[11.5px] font-semibold opacity-70 hover:opacity-100">
          <ArrowLeft size={13} /> PortfolioGenie
        </Link>
        <div className="flex items-center gap-2">
          {row.githubUser && (
            <a
              href={`https://github.com/${row.githubUser}`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 text-[11.5px] font-semibold opacity-70 hover:opacity-100"
            >
              <Github size={13} /> @{row.githubUser}
            </a>
          )}
          <button
            onClick={() => setContactOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold"
            style={{ background: row.colors?.primary || '#111', color: readableOn(row.colors?.primary || '#111') }}
          >
            <Mail size={13} /> Contact
          </button>
        </div>
      </div>

      <div className="flex-1 w-full">
        <div className="max-w-[1000px] mx-auto">
          <PortfolioPreview
            fluid
            data={row.data}
            layout={row.layout}
            colors={row.colors}
            logo={row.logo}
            onContact={() => setContactOpen(true)}
            // The PortfolioGenie bar sits above, so a template's own sticky nav
            // parks underneath it instead of covering it.
            stickyTop="calc(env(safe-area-inset-top, 0px) + 54px)"
          />
        </div>
      </div>

      {!!activity?.length && (
        <div className="max-w-[1000px] mx-auto w-full px-5 md:px-10 pb-8">
          <div className="rounded-2xl p-4" style={{ border: '1px solid rgba(128,128,128,.25)' }}>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: ink, opacity: 0.6 }}>
              Live GitHub activity
            </div>
            <ul className="space-y-1.5">
              {activity.map((a, i) => (
                <li key={i} className="text-[12px] flex items-center gap-2" style={{ color: ink, opacity: 0.8 }}>
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: row.colors?.accent || '#888' }} />
                  <strong className="font-semibold">{a.type}</strong>
                  <span className="truncate">{a.repo}</span>
                  <span className="ml-auto shrink-0 opacity-60">{new Date(a.at).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
            <p className="text-[10.5px] mt-2" style={{ color: ink, opacity: 0.45 }}>
              Fetched from GitHub when this page loaded — as of {new Date().toLocaleString()}.
            </p>
          </div>
        </div>
      )}

      <div className="text-center py-6 px-4" style={{ borderTop: `1px solid ${ink === '#ffffff' ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.07)'}` }}>
        <Link to="/" className="text-[11.5px] font-semibold inline-flex items-center gap-1.5" style={{ color: ink, opacity: 0.55 }}>
          <Sparkles size={12} /> Built with PortfolioGenie — build yours
        </Link>
      </div>

      <ContactForm row={row} open={contactOpen} onClose={() => setContactOpen(false)} onSent={() => toast('Message sent', 'success')} />
    </div>
  )
}

function ContactForm({ row, open, onClose, onSent }) {
  const [user, setUser] = useState(() => auth.getCurrentUser())
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => auth.onAuthChange(setUser), [])

  useEffect(() => {
    if (!user) return
    setForm((f) => ({
      ...f,
      name: f.name || user.displayName || '',
      email: f.email || user.email || '',
    }))
  }, [user])

  async function send() {
    if (!form.name.trim() || !form.message.trim()) return setError('A name and a message are required.')
    const address = form.email.trim()
    if (address && !/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(address)) {
      return setError('That email address does not look right — check it, or leave it empty.')
    }
    setBusy(true)
    setError('')
    setNote('')
    try {
      const { emailError } = await sendMessage({
        conversationId: newConversationId(),
        portfolio: {
          slug: row.slug,
          name: row.name,
          ownerId: row.ownerId,
          ownerName: row.data?.name || row.name || 'the owner',
          ownerEmail: row.data?.links?.email || row.data?.email || '',
        },
        visitor: { id: user?.id || '', name: form.name.trim(), email: address },
        author: { side: 'visitor', id: user?.id || '', name: form.name.trim(), email: address },
        body: form.message.trim(),
      })
      setDone(true)
      if (emailError) setNote('It is saved in the dashboard, but the email copy could not be sent.')
      onSent?.()
    } catch {
      setError('The message could not be sent. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function close() {
    onClose()
    setTimeout(() => { setDone(false); setForm({ name: '', email: '', message: '' }); setError(''); setNote('') }, 250)
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={done ? 'Message sent' : `Contact ${row.name}`}
      subtitle={done ? (user ? 'Saved in both dashboards — yours and theirs.' : 'Saved in their dashboard.') : 'Sent as a conversation — replies reach you in your dashboard and by email.'}
      footer={
        done ? (
          <Button onClick={close}>Done</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={close}>Cancel</Button>
            <Button onClick={send} loading={busy}><Send size={14} /> Send</Button>
          </>
        )
      }
    >
      {done ? (
        <div className="py-2 space-y-2.5">
          <p className="text-[13px] leading-relaxed muted text-center">
            {user
              ? `Thanks — this is in your dashboard too, and ${row.name} has it in theirs. Replies from either of you show up in both places and arrive by email.`
              : `Thanks — ${row.name} has your message in their dashboard.${form.email.trim() ? ` Replies will be emailed to ${form.email.trim()}.` : ''}`}
          </p>
          {!user && (
            <p className="text-[11.5px] leading-relaxed muted text-center">
              Without an account you cannot see the conversation itself. To follow it in a dashboard,{' '}
              <Link to={`/signin?next=${encodeURIComponent(`/p/${row.slug}`)}`} className="underline">sign in or create one</Link>{' '}
              and send again.
            </p>
          )}
          {note && <p className="text-[11.5px] text-center" style={{ color: '#b45309' }}>{note}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Your name">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Your email" hint="Only used to email you the reply.">
              <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
          </div>
          <Field label="Message">
            <textarea className="input min-h-[120px] leading-relaxed" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </Field>
          {!user && (
            <p className="text-[11.5px] leading-relaxed muted">
              Signed out: your message still arrives, but the conversation lives in email only.{' '}
              <Link to={`/signin?next=${encodeURIComponent(`/p/${row.slug}`)}`} className="underline">Sign in</Link>{' '}
              first to keep it in your dashboard.
            </p>
          )}
          {error && <p className="text-[12px]" style={{ color: '#b45309' }}>{error}</p>}
        </div>
      )}
    </Modal>
  )
}
