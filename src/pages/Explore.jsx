import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, Compass, ExternalLink, FileText, Mail, Plus, Search, Send, Star } from 'lucide-react'
import PortfolioPreview, { PreviewFrame } from '../components/PortfolioPreview'
import { Button, Empty, Field, Modal, SectionHead, Skeleton, Spinner, useToast } from '../components/ui'
import { LEVELS, SPECIALTIES } from '../data/templates'
import { useLiveShared } from '../lib/useLive'
import { db } from '../lib/db'
import { auth } from '../lib/auth'
import { storage } from '../lib/storage'
import { makeSlug } from '../data/templates'
import { rememberDestination, signInPath } from '../hooks/intent'
import { publicUrlFor } from '../components/QRPanel'
import { newConversationId, sendMessage } from '../hooks/threads'

export default function Explore() {
  const navigate = useNavigate()
  const toast = useToast()
  const { data: rows, loading } = useLiveShared('gallery', { order: '-updatedAt' })
  const [q, setQ] = useState('')
  const [specialty, setSpecialty] = useState('all')
  const [level, setLevel] = useState('all')
  const [contact, setContact] = useState(null)
  const [submitOpen, setSubmitOpen] = useState(false)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (rows || [])
      .filter((r) => r.listed && !r.adminHidden)
      .filter((r) => specialty === 'all' || r.specialty === specialty)
      .filter((r) => level === 'all' || r.level === level)
      .filter((r) => {
        if (!needle) return true
        return [r.name, r.title, r.specialty, (r.skills || []).join(' '), r.summary]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle)
      })
      // Featured by the site owner come first; the rest keep the newest-first order.
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))
  }, [rows, q, specialty, level])

  return (
    <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
      <SectionHead
        eyebrow="Explore"
        title="Portfolios built here"
        body="Every portfolio below was published by its owner and opted in to this gallery. Contact goes through a form — no email addresses are exposed."
        action={
          <Button variant="soft" onClick={() => setSubmitOpen(true)}>
            <Plus size={15} /> Submit yours
          </Button>
        }
      />

      <div className="grid gap-2.5 sm:grid-cols-[1fr_auto_auto] mb-6">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 muted" />
          <input
            className="input !pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search a name, a skill, a role…"
          />
        </div>
        <select className="input sm:w-auto" value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
          <option value="all">All specialties</option>
          {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="input sm:w-auto" value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="all">Any level</option>
          {LEVELS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}
        </div>
      ) : list.length === 0 ? (
        <Empty
          icon={Compass}
          title={(rows || []).length ? 'Nothing matches those filters' : 'The gallery is empty — for now'}
          body={
            (rows || []).length
              ? 'Try clearing the search or picking a different specialty.'
              : 'Published portfolios land here when their owners opt in. Be the first one listed.'
          }
          action={
            (rows || []).length ? (
              <Button variant="soft" onClick={() => { setQ(''); setSpecialty('all'); setLevel('all') }}>Clear filters</Button>
            ) : (
              <Button onClick={() => navigate('/build')}>Build my portfolio</Button>
            )
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((r, i) => (
            <article key={r.id} className="card overflow-hidden flex flex-col animate-rise" style={{ animationDelay: `${Math.min(i, 6) * 45}ms` }}>
              {r.data ? (
                <button onClick={() => navigate(`/p/${r.slug}`)} className="relative group text-left">
                  <PreviewFrame style={{ height: 200 }}>
                    <PortfolioPreview data={r.data} layout={r.layout || 'spotlight'} colors={r.colors} logo={r.logo} />
                  </PreviewFrame>
                  <span className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition" style={{ background: 'rgba(0,0,0,.3)' }}>
                    <span className="chip !bg-white !text-black"><ArrowUpRight size={13} /> Open portfolio</span>
                  </span>
                  {r.featured && (
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm" style={{ background: '#FACC15', color: '#1a1400' }}>
                      <Star size={10} fill="currentColor" /> Featured
                    </span>
                  )}
                </button>
              ) : (
                <a
                  href={r.url || r.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-[200px] flex flex-col items-center justify-center gap-2 transition hover:opacity-90"
                  style={{ background: 'var(--surface-2)' }}
                >
                  {r.pdfUrl ? <FileText size={26} className="muted" /> : <ExternalLink size={26} className="muted" />}
                  <span className="text-[12px] muted">External portfolio — opens in a new tab</span>
                </a>
              )}

              <div className="p-4 flex flex-col flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-[15px] truncate">{r.name}</h3>
                    <p className="text-[12px] muted truncate">{r.title}</p>
                  </div>
                  {r.level && <span className="chip !text-[10px] shrink-0">{r.level}</span>}
                </div>
                {r.summary && <p className="text-[12px] muted leading-relaxed mt-2 line-clamp-2">{r.summary}</p>}
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {(r.skills || []).slice(0, 4).map((s) => <span key={s} className="chip !text-[10.5px] !py-0.5">{s}</span>)}
                </div>
                <div className="flex gap-2 mt-3.5">
                  {r.data ? (
                    <Button variant="soft" className="flex-1 !min-h-[38px] !py-1.5 text-xs" onClick={() => navigate(`/p/${r.slug}`)}>
                      View portfolio
                    </Button>
                  ) : (
                    <Button variant="soft" className="flex-1 !min-h-[38px] !py-1.5 text-xs" onClick={() => window.open(r.url || r.pdfUrl, '_blank')}>
                      Open
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    className="!min-h-[38px] !py-1.5 text-xs"
                    onClick={() => setContact(r)}
                    disabled={!r.ownerId}
                    title={!r.ownerId ? 'This owner has no contact form' : 'Send a message'}
                  >
                    <Mail size={13} /> Contact
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="text-[11.5px] muted mt-8 leading-relaxed max-w-2xl">
        Owners control their listing: unlisting hides a portfolio from this gallery while its direct link keeps working,
        and removing it takes the page offline entirely.
      </p>

      <ContactModal row={contact} onClose={() => setContact(null)} />
      <SubmitModal open={submitOpen} onClose={() => setSubmitOpen(false)} onDone={() => toast('Submitted — it is live in the gallery', 'success')} />
    </div>
  )
}

function ContactModal({ row, onClose }) {
  const [user, setUser] = useState(() => auth.getCurrentUser())
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => auth.onAuthChange(setUser), [])

  useEffect(() => {
    if (!user) return
    setForm((f) => ({ ...f, name: f.name || user.displayName || '', email: f.email || user.email || '' }))
  }, [user])

  async function send() {
    if (!form.name.trim() || !form.message.trim()) {
      setError('A name and a message are required.')
      return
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
        visitor: { id: user?.id || '', name: form.name.trim(), email: form.email.trim() },
        author: { side: 'visitor', id: user?.id || '', name: form.name.trim(), email: form.email.trim() },
        body: form.message.trim(),
      })
      setDone(true)
      if (emailError) setNote('Saved in the dashboard, but the email copy could not be sent.')
    } catch {
      setError('The message could not be sent. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={!!row}
      onClose={() => { onClose(); setDone(false); setForm({ name: '', email: '', message: '' }) }}
      title={done ? 'Message sent' : `Contact ${row?.name || ''}`}
      subtitle={done
        ? (user ? 'Saved in both dashboards — yours and theirs.' : 'Saved in their dashboard, and emailed to them.')
        : 'Sent as a conversation — replies reach you in your dashboard and by email.'}
      footer={
        done ? (
          <Button onClick={() => { onClose(); setDone(false); setForm({ name: '', email: '', message: '' }) }}>Done</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button onClick={send} loading={busy}><Send size={14} /> Send message</Button>
          </>
        )
      }
    >
      {done ? (
        <div className="text-center py-6">
          <div className="w-12 h-12 rounded-full grid place-items-center mx-auto mb-3" style={{ background: 'rgb(var(--color-primary) / 0.12)', color: 'rgb(var(--color-primary))' }}>
            <Send size={20} />
          </div>
          <p className="text-[13.5px] muted">Your message is on its way to {row?.name}.</p>
          {note && <p className="text-[11.5px] mt-2" style={{ color: '#b45309' }}>{note}</p>}
          {!user && (
            <p className="text-[11.5px] muted mt-3 max-w-sm mx-auto leading-relaxed">
              Without an account you cannot follow the conversation. Sign in first to keep it in your dashboard.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Your name">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Jane Recruiter" />
            </Field>
            <Field label="Your email (optional)">
              <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="jane@company.com" />
            </Field>
          </div>
          <Field label="Message">
            <textarea
              className="input min-h-[120px] leading-relaxed"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Hi — we are hiring for a role that looks like a good fit…"
            />
          </Field>
          {error && <p className="text-[12px]" style={{ color: '#b45309' }}>{error}</p>}
          {!user && (
            <p className="text-[11.5px] leading-relaxed muted">
              Signed out: your message still arrives, but the conversation lives in email only. Sign in first to keep it
              in your dashboard.
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}

function SubmitModal({ open, onClose, onDone }) {
  const [form, setForm] = useState({ name: '', title: '', specialty: SPECIALTIES[0], level: LEVELS[2], skills: '', url: '' })
  const [pdf, setPdf] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()
  const navigate = useNavigate()

  async function submit() {
    if (!form.name.trim()) return setError('Your name is required.')
    if (!form.url.trim() && !pdf) return setError('Add a link to your portfolio or upload a PDF.')
    setBusy(true)
    setError('')
    try {
      if (!auth.isAuthenticated()) {
        rememberDestination('/explore')
        toast('Log in first so you can edit or remove your listing later.', 'error')
        navigate(signInPath('/explore'))
        setBusy(false)
        return
      }
      const user = auth.getCurrentUser()
      let pdfUrl = ''
      if (pdf) {
        const up = await storage.upload(pdf, pdf.name)
        pdfUrl = up.url
      }
      const slug = makeSlug(form.name)
      await db.insertShared(
        'gallery',
        {
          slug,
          ownerId: user.id,
          name: form.name.trim(),
          title: form.title.trim(),
          specialty: form.specialty,
          level: form.level,
          skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
          summary: 'Submitted from an existing portfolio.',
          listed: true,
          external: true,
          url: form.url.trim(),
          pdfUrl,
          updatedAt: new Date().toISOString(),
        },
        slug,
        { visibleTo: 'public' },
      )
      // A private row as well, so the owner can manage this listing from the dashboard.
      await db.insert('portfolios', {
        slug,
        external: true,
        url: form.url.trim(),
        pdfUrl,
        listed: true,
        published: true,
        data: {
          name: form.name.trim(),
          title: form.title.trim(),
          specialty: form.specialty,
          level: form.level,
          skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
        },
      })
      onDone()
      onClose()
      setForm({ name: '', title: '', specialty: SPECIALTIES[0], level: LEVELS[2], skills: '', url: '' })
      setPdf(null)
    } catch {
      setError('The portfolio could not be submitted. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Submit an existing portfolio"
      subtitle="A link or a PDF. Listing is opt-in and you can remove it at any time."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={busy}>Submit to gallery</Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Your name">
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Professional title">
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Front-End Engineer" />
          </Field>
          <Field label="Specialty">
            <select className="input" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })}>
              {SPECIALTIES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Level">
            <select className="input" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
              {LEVELS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Top skills" hint="Comma separated — these are searchable.">
          <input className="input" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="React, TypeScript, CSS" />
        </Field>
        <Field label="Portfolio link">
          <input className="input" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://yoursite.dev" />
        </Field>
        <Field label="…or a PDF" hint="Uploaded file is public — it is shown to gallery visitors.">
          <input
            type="file"
            accept="application/pdf"
            className="input !py-2 text-[12.5px]"
            onChange={(e) => setPdf(e.target.files?.[0] || null)}
          />
        </Field>
        {error && <p className="text-[12px]" style={{ color: '#b45309' }}>{error}</p>}
      </div>
    </Modal>
  )
}
