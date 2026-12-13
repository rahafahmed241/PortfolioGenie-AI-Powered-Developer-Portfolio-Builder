import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Copy, ExternalLink, Eye, EyeOff, LayoutDashboard, Pencil, Plus,
  QrCode, Trash2,
} from 'lucide-react'
import { Button, Empty, Modal, SectionHead, Skeleton, useToast } from '../components/ui'
import PortfolioPreview, { PreviewFrame } from '../components/PortfolioPreview'
import QRPanel, { publicUrlFor } from '../components/QRPanel'
import OwnerAccountCard from '../components/OwnerAccountCard'
import MessagesPanel from '../components/MessagesPanel'
import { auth } from '../lib/auth'
import { db } from '../lib/db'
import { useLive, useLiveShared } from '../lib/useLive'
import { groupConversations } from '../hooks/threads'

export default function Dashboard() {
  const navigate = useNavigate()
  const toast = useToast()
  const [user, setUser] = useState(() => auth.getCurrentUser())
  const [qr, setQr] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [params] = useSearchParams()
  const threadId = params.get('thread') || ''
  // A link from an email notification opens straight into its conversation.
  const [tab, setTab] = useState(() => (params.get('thread') ? 'messages' : 'portfolios'))

  useEffect(() => auth.onAuthChange(setUser), [])

  // An email link that arrives while the dashboard is already open still opens
  // its conversation.
  useEffect(() => {
    if (params.get('thread')) setTab('messages')
  }, [params])

  const { data: portfolios, loading } = useLive('portfolios', { order: '-updatedAt' })
  const { data: messages, loading: messagesLoading } = useLiveShared('messages', { order: '-createdAt' })

  const mine = useMemo(() => (portfolios || []).filter((p) => p.data?.name || p.slug), [portfolios])
  const conversations = useMemo(() => groupConversations(messages), [messages])
  const unread = conversations.reduce((n, c) => n + c.unread, 0)
  async function copyLink(slug) {
    try {
      await navigator.clipboard.writeText(publicUrlFor(slug))
      toast('Link copied', 'success')
    } catch {
      toast(publicUrlFor(slug))
    }
  }

  async function toggleListed(p) {
    try {
      await db.update('portfolios', p.id, { listed: !p.listed })
      if (p.slug) await db.updateShared('gallery', p.slug, { listed: !p.listed })
      toast(!p.listed ? 'Listed in Explore' : 'Hidden from Explore — the link still works', 'success')
    } catch {
      toast('Could not update the listing', 'error')
    }
  }

  async function remove(p) {
    try {
      if (p.slug) await db.deleteShared('gallery', p.slug).catch(() => {})
      await db.delete('portfolios', p.id)
      toast('Portfolio deleted', 'success')
    } catch {
      toast('Could not delete — try again.', 'error')
    } finally {
      setConfirmDelete(null)
    }
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="w-14 h-14 rounded-2xl grid place-items-center mx-auto mb-4" style={{ background: 'var(--surface-2)' }}>
          <LayoutDashboard size={24} className="muted" />
        </div>
        <h1 className="text-2xl font-semibold mb-2">Your dashboard lives behind an account</h1>
        <p className="text-[13.5px] muted leading-relaxed mb-6 max-w-md mx-auto">
          Signing in keeps your portfolios, QR codes and contact messages tied to you — and lets you edit them from any device.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
          <Button onClick={() => navigate(`/signin?next=${encodeURIComponent(threadId ? `/dashboard?thread=${encodeURIComponent(threadId)}` : '/dashboard')}`)}>
            <LayoutDashboard size={15} /> Sign in or create an account
          </Button>
          <Button variant="ghost" onClick={() => navigate('/templates')}>Browse templates instead</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
      <SectionHead
        eyebrow="Dashboard"
        title="Everything you have published"
        body="Edit a draft, grab a QR code, read messages from employers, or take something offline."
        action={<Button onClick={() => navigate('/build')}><Plus size={15} /> New portfolio</Button>}
      />

      <OwnerAccountCard />

      <div className="flex items-center gap-2 mb-6 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setTab('portfolios')}
          className="chip whitespace-nowrap"
          style={tab === 'portfolios' ? { background: 'rgb(var(--color-primary))', color: 'var(--on-primary)', borderColor: 'transparent' } : undefined}
        >
          Portfolios · {mine.length}
        </button>
        <button
          onClick={() => setTab('messages')}
          className="chip whitespace-nowrap"
          style={tab === 'messages' ? { background: 'rgb(var(--color-primary))', color: 'var(--on-primary)', borderColor: 'transparent' } : undefined}
        >
          Messages · {conversations.length}{unread ? ` (${unread} new)` : ''}
        </button>
      </div>

      {tab === 'portfolios' && (
        <>
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}</div>
          ) : mine.length === 0 ? (
            <Empty
              icon={LayoutDashboard}
              title="No portfolios yet"
              body="Start the wizard — it autosaves as you type, so you can stop and pick it up later."
              action={<Button onClick={() => navigate('/build')}>Start building</Button>}
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {mine.map((p) => {
                const d = p.data || {}
                return (
                  <article key={p.id} className="card overflow-hidden flex flex-col">
                    {p.external ? (
                      <a
                        href={p.url || p.pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="h-[170px] flex flex-col items-center justify-center gap-2"
                        style={{ background: 'var(--surface-2)' }}
                      >
                        <ExternalLink size={22} className="muted" />
                        <span className="text-[11.5px] muted">External portfolio</span>
                      </a>
                    ) : (
                      <PreviewFrame style={{ height: 170 }}>
                        <PortfolioPreview data={d} layout={p.layout || 'spotlight'} colors={p.colors} logo={p.logo} />
                      </PreviewFrame>
                    )}
                    <div className="p-4 flex flex-col flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-[14.5px] truncate">{d.name || 'Untitled'}</h3>
                          <p className="text-[11.5px] muted truncate">{d.title || 'No title yet'}</p>
                        </div>
                        <span className="chip !text-[10px] shrink-0" style={p.published ? { background: 'rgb(var(--color-primary) / 0.12)', borderColor: 'transparent', color: 'rgb(var(--color-primary))' } : undefined}>
                          {p.published ? 'Live' : 'Draft'}
                        </span>
                      </div>

                      {p.published && p.slug ? (
                        <div className="mt-2.5 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5" style={{ background: 'var(--surface-2)' }}>
                          <span className="text-[10.5px] truncate flex-1 muted">{publicUrlFor(p.slug).replace(/^https?:\/\//, '')}</span>
                          <button onClick={() => copyLink(p.slug)} className="shrink-0 muted hover:opacity-60" aria-label="Copy link"><Copy size={12} /></button>
                          <a href={publicUrlFor(p.slug)} target="_blank" rel="noreferrer" className="shrink-0 muted hover:opacity-60" aria-label="Open"><ExternalLink size={12} /></a>
                        </div>
                      ) : (
                        <p className="text-[11.5px] muted mt-2.5">Not published yet</p>
                      )}

                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {!p.external && (
                          <button onClick={() => navigate(`/build/${p.id}`)} className="chip hover:opacity-70"><Pencil size={11} /> Edit</button>
                        )}
                        {p.published && p.slug && (
                          <>
                            <button onClick={() => setQr(p)} className="chip hover:opacity-70"><QrCode size={11} /> QR</button>
                            <button onClick={() => toggleListed(p)} className="chip hover:opacity-70">
                              {p.listed ? <><Eye size={11} /> Listed</> : <><EyeOff size={11} /> Unlisted</>}
                            </button>
                          </>
                        )}
                        <button onClick={() => setConfirmDelete(p)} className="chip hover:opacity-70" style={{ color: '#dc2626' }}>
                          <Trash2 size={11} /> Delete
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      {tab === 'messages' && <MessagesPanel rows={messages} loading={messagesLoading} />}

      <QRPanel
        open={!!qr}
        onClose={() => setQr(null)}
        slug={qr?.slug}
        name={qr?.data?.name}
        title={qr?.data?.title}
        colors={qr?.colors}
        logo={qr?.logo}
      />

      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Delete this portfolio?"
        subtitle="This removes the draft and takes the public page offline. It cannot be undone."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Keep it</Button>
            <Button variant="danger" onClick={() => remove(confirmDelete)}>Delete permanently</Button>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed muted">
          <strong style={{ color: 'var(--ink)' }}>{confirmDelete?.data?.name || 'This portfolio'}</strong> will be deleted,
          along with its gallery listing and QR link.
        </p>
      </Modal>

      <p className="text-[11.5px] muted mt-8">
        Need a different portfolio? <Link to="/templates" className="underline">Start from a template</Link> or{' '}
        <Link to="/review" className="underline">score one you already have</Link>.
      </p>
    </div>
  )
}
