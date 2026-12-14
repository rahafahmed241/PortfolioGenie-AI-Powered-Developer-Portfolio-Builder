import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Compass, ExternalLink, Eye, EyeOff, FileText, LayoutGrid, MessageSquare, Palette, Pencil, Plus,
  RefreshCw, Search, ShieldCheck, Sparkles, Star, Trash2, Users,
} from 'lucide-react'
import { Button, Empty, Field, Modal, SectionHead, Segmented, Skeleton, Spinner, useToast } from '../components/ui'
import PortfolioPreview, { PreviewFrame } from '../components/PortfolioPreview'
import { LAYOUTS, PALETTES, SPECIALTIES, STYLE_OPTIONS } from '../data/templates'
import { useIsOwner } from '../hooks/useOwner'
import { apiFetch } from '../lib/supabase'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import {
  BUILTIN_TEMPLATES, allManagedTemplates, createCustomTemplate, deleteCustomTemplate,
  onSiteTemplatesChange, refreshSiteTemplates, setTemplateFeatured, setTemplateHidden,
  siteTemplatesState, updateCustomTemplate,
} from '../lib/siteTemplates'

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'templates', label: 'Templates' },
  { value: 'explore', label: 'Explore' },
]

const layoutName = (id) => LAYOUTS.find((l) => l.id === id)?.name || id
const styleName = (id) => STYLE_OPTIONS.find((s) => s.id === id)?.label || id

function shortDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

function timeAgo(iso) {
  if (!iso) return 'never'
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`
  return shortDate(iso)
}

export default function Admin() {
  const owner = useIsOwner()
  const navigate = useNavigate()
  const [tab, setTab] = useState('overview')

  if (!owner) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <Empty
          icon={ShieldCheck}
          title="This page is for the app owner"
          body="Sign in with the owner account to manage templates, Explore and see how the site is doing."
          action={<Button variant="soft" onClick={() => navigate('/dashboard')}>Go to my dashboard</Button>}
        />
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
      <SectionHead
        eyebrow="Admin"
        title="Run PortfolioGenie"
        body="Numbers at a glance, the templates everyone can start from, and what appears in Explore."
      />
      <div className="mb-6">
        <Segmented options={TABS} value={tab} onChange={setTab} />
      </div>
      {tab === 'overview' && <Overview onGo={setTab} />}
      {tab === 'templates' && <TemplatesAdmin />}
      {tab === 'explore' && <ExploreAdmin />}
    </div>
  )
}

/* ── Overview ─────────────────────────────────────────── */

function Overview({ onGo }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      setData(await apiFetch('/api/admin', { action: 'overview' }))
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  if (loading && !data) {
    return (
      <div className="grid gap-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[104px]" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold mb-1">Could not load the numbers</p>
        <p className="text-[13px] muted mb-4">{error.message}</p>
        <Button variant="soft" onClick={load}><RefreshCw size={14} /> Try again</Button>
      </div>
    )
  }

  const t = data.totals
  return (
    <div className="grid gap-4 animate-fade">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile icon={Users} label="Accounts" value={t.users} note={`+${t.users7d} this week`} />
        <StatTile icon={LayoutGrid} label="Portfolios" value={t.portfolios} note={`${t.published} published`} />
        <StatTile icon={Compass} label="In Explore" value={t.inExplore} note={`${t.featured} featured · ${t.hiddenByAdmin} hidden`} onClick={() => onGo('explore')} />
        <StatTile icon={MessageSquare} label="Messages" value={t.messages} note={`+${t.messages7d} this week`} />
      </div>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4">
        <section className="card p-4 md:p-5">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h3 className="font-semibold text-[15px]">New accounts</h3>
            <span className="text-[11.5px] muted">Last 14 days</span>
          </div>
          <DayBars days={data.signupsByDay} />
        </section>

        <section className="card p-4 md:p-5">
          <div className="flex items-baseline justify-between gap-2 mb-4">
            <h3 className="font-semibold text-[15px]">Layouts people choose</h3>
            <span className="text-[11.5px] muted">{t.portfolios} portfolios</span>
          </div>
          <LayoutBars rows={data.layouts} total={t.portfolios} />
        </section>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <section className="card p-4 md:p-5">
          <h3 className="font-semibold text-[15px] mb-3">Newest accounts</h3>
          {data.recentUsers.length === 0 ? (
            <p className="text-[13px] muted">No accounts yet.</p>
          ) : (
            <ul className="divide-y hairline">
              {data.recentUsers.map((u) => (
                <li key={u.id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={u.displayName} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-medium truncate">
                      {u.displayName}
                      {u.owner && <span className="chip !text-[9.5px] !py-0 ml-1.5 align-middle">Owner</span>}
                    </p>
                    <p className="text-[11.5px] muted truncate">@{u.handle} · joined {shortDate(u.joinedAt)}</p>
                  </div>
                  <span className="text-[11px] muted shrink-0 text-right">last seen<br />{timeAgo(u.lastLoginAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-4 md:p-5">
          <h3 className="font-semibold text-[15px] mb-3">Recently published</h3>
          {data.recentPublished.length === 0 ? (
            <p className="text-[13px] muted">Nothing published yet.</p>
          ) : (
            <ul className="divide-y hairline">
              {data.recentPublished.map((g) => (
                <li key={g.slug} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-medium truncate">{g.name || g.slug}</p>
                    <p className="text-[11.5px] muted truncate">{g.title || '—'} · {timeAgo(g.updatedAt)}</p>
                  </div>
                  {g.hidden && <span className="chip !text-[10px] shrink-0"><EyeOff size={10} /> Hidden</span>}
                  <a href={`#/p/${g.slug}`} target="_blank" rel="noreferrer" className="btn btn-ghost !min-h-[34px] !px-2.5 shrink-0" aria-label="Open portfolio">
                    <ExternalLink size={14} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="text-[11.5px] muted flex items-center gap-2">
        Updated {timeAgo(data.generatedAt)}
        <button onClick={load} className="inline-flex items-center gap-1 underline underline-offset-2" disabled={loading}>
          {loading ? <Spinner size={12} /> : <RefreshCw size={12} />} Refresh
        </button>
      </p>
    </div>
  )
}

function StatTile({ icon: Icon, label, value, note, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={`card p-4 text-left ${onClick ? 'transition hover:-translate-y-0.5' : ''}`}>
      <div className="flex items-center gap-2 text-[12px] muted mb-2">
        <Icon size={14} /> {label}
      </div>
      <div className="text-3xl font-semibold display leading-none">{value.toLocaleString()}</div>
      <div className="text-[11.5px] muted mt-2 truncate">{note}</div>
    </Tag>
  )
}

function DayBars({ days }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...days.map((d) => d.count))
  const total = days.reduce((n, d) => n + d.count, 0)
  const shown = hover !== null ? days[hover] : null
  return (
    <div>
      <div className="h-6 text-[12px] mb-1" aria-live="polite">
        {shown ? (
          <span><strong>{shown.count}</strong> <span className="muted">on {new Date(shown.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span></span>
        ) : (
          <span><strong>{total}</strong> <span className="muted">in total</span></span>
        )}
      </div>
      <div className="relative h-40 flex items-end gap-[2px]" style={{ borderBottom: '1px solid var(--line)' }} onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => (
          <div
            key={d.date}
            className="flex-1 h-full flex items-end cursor-default"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            tabIndex={0}
            role="img"
            aria-label={`${d.date}: ${d.count} new accounts`}
          >
            <div
              className="w-full transition-[height,opacity] duration-500"
              style={{
                height: d.count ? `${Math.max(4, (d.count / max) * 100)}%` : '2px',
                background: d.count ? 'rgb(var(--color-primary))' : 'var(--line)',
                borderRadius: '4px 4px 0 0',
                opacity: hover === null || hover === i ? 1 : 0.45,
              }}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10.5px] muted mt-1.5">
        <span>{new Date(days[0].date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
        <span>Today</span>
      </div>
    </div>
  )
}

function LayoutBars({ rows, total }) {
  if (!rows.length) return <p className="text-[13px] muted">No portfolios yet.</p>
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <ul className="space-y-2.5">
      {rows.slice(0, 7).map((r) => (
        <li key={r.layout} title={`${r.count} of ${total}`}>
          <div className="flex items-baseline justify-between text-[12.5px] mb-1">
            <span className="truncate">{layoutName(r.layout)}</span>
            <span className="muted tabular-nums">{r.count}</span>
          </div>
          <div className="h-2 rounded-full" style={{ background: 'var(--surface-2)' }}>
            <div className="h-2 rounded-full transition-[width] duration-700" style={{ width: `${(r.count / max) * 100}%`, background: 'rgb(var(--color-primary))' }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Avatar({ name }) {
  const letters = String(name || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <span className="w-9 h-9 rounded-full grid place-items-center text-[12px] font-bold shrink-0" style={{ background: 'var(--surface-2)', color: 'var(--ink)' }}>
      {letters}
    </span>
  )
}

/* ── Templates ────────────────────────────────────────── */

function useManagedTemplates() {
  const [list, setList] = useState(() => allManagedTemplates(siteTemplatesState()))
  useEffect(() => onSiteTemplatesChange((s) => setList(allManagedTemplates(s))), [])
  useEffect(() => { refreshSiteTemplates().catch(() => {}) }, [])
  return list
}

function TemplatesAdmin() {
  const toast = useToast()
  const list = useManagedTemplates()
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(null)
  const [editing, setEditing] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const counts = {
    all: list.length,
    custom: list.filter((t) => t.custom).length,
    featured: list.filter((t) => t.featured).length,
    hidden: list.filter((t) => t.hidden).length,
  }
  const shown = list.filter((t) =>
    filter === 'all' ? true : filter === 'custom' ? t.custom : filter === 'featured' ? t.featured : t.hidden,
  )

  async function run(id, fn, okMsg) {
    setBusy(id)
    try {
      await fn()
      toast(okMsg, 'success')
    } catch (e) {
      toast(e?.code === 'RULE_DENIED' ? 'Only the owner can change templates.' : 'Could not save — try again.', 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="animate-fade">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            ['all', 'All'], ['custom', 'Made by you'], ['featured', 'Featured'], ['hidden', 'Hidden'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className="chip !py-1.5 !px-3 shrink-0 transition"
              style={filter === id ? { background: 'var(--ink)', color: 'var(--surface)', borderColor: 'transparent' } : undefined}
            >
              {label} <span className="opacity-60">{counts[id]}</span>
            </button>
          ))}
        </div>
        <Button onClick={() => setEditing({})}><Plus size={15} /> New template</Button>
      </div>

      <p className="text-[12px] muted mb-4 leading-relaxed max-w-3xl">
        Featured templates come first on the Templates page and in the builder. Hidden templates disappear for everyone —
        portfolios already using one keep their look. PDF templates are not managed here.
      </p>

      {shown.length === 0 ? (
        <Empty
          icon={filter === 'custom' ? Palette : LayoutGrid}
          title={filter === 'custom' ? 'No templates of your own yet' : 'Nothing here'}
          body={filter === 'custom' ? 'Start from any template, then give it your own name, layout and colours.' : 'Pick another filter to see the rest.'}
          action={filter === 'custom' ? <Button onClick={() => setEditing({})}><Plus size={15} /> New template</Button> : null}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((t) => (
            <article key={t.id} className="card overflow-hidden flex flex-col" style={t.hidden ? { opacity: 0.6 } : undefined}>
              <div className="relative">
                <PreviewFrame style={{ height: 170 }}>
                  <PortfolioPreview data={t.data} layout={t.layout} colors={t.colors} />
                </PreviewFrame>
                <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                  {t.featured && <Badge tone="star"><Star size={10} fill="currentColor" /> Featured</Badge>}
                  {t.custom && <Badge><Palette size={10} /> Yours</Badge>}
                  {t.hidden && <Badge><EyeOff size={10} /> Hidden</Badge>}
                  {t.premium && <Badge><Sparkles size={10} /> Live Site</Badge>}
                </div>
              </div>
              <div className="p-4 flex flex-col flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-[15px] truncate">{t.name}</h3>
                  <ColorDots colors={t.colors} />
                </div>
                <p className="text-[11.5px] muted mt-0.5 truncate">
                  {layoutName(t.layout)} · {styleName(t.style)}
                  {t.custom && ` · from ${BUILTIN_TEMPLATES.find((b) => b.id === t.baseId)?.name || '—'}`}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-3.5">
                  <Button
                    variant="soft"
                    className="!min-h-[34px] !py-1 !px-3 text-xs"
                    loading={busy === `${t.id}:f`}
                    onClick={() => run(`${t.id}:f`, () => setTemplateFeatured(t.id, !t.featured), t.featured ? 'No longer featured' : 'Featured — it now comes first')}
                  >
                    <Star size={13} fill={t.featured ? 'currentColor' : 'none'} /> {t.featured ? 'Unfeature' : 'Feature'}
                  </Button>
                  <Button
                    variant="soft"
                    className="!min-h-[34px] !py-1 !px-3 text-xs"
                    loading={busy === `${t.id}:h`}
                    onClick={() => run(`${t.id}:h`, () => setTemplateHidden(t.id, !t.hidden), t.hidden ? 'Visible again' : 'Hidden from everyone')}
                  >
                    {t.hidden ? <Eye size={13} /> : <EyeOff size={13} />} {t.hidden ? 'Show' : 'Hide'}
                  </Button>
                  {t.custom && (
                    <>
                      <Button variant="ghost" className="!min-h-[34px] !py-1 !px-2.5 text-xs" onClick={() => setEditing(t)} aria-label="Edit">
                        <Pencil size={13} /> Edit
                      </Button>
                      <Button variant="ghost" className="!min-h-[34px] !py-1 !px-2.5 text-xs" onClick={() => setConfirm(t)} aria-label="Delete">
                        <Trash2 size={13} />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && <TemplateEditor template={editing} onClose={() => setEditing(null)} />}

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Delete “${confirm?.name}”?`}
        subtitle="It disappears from the Templates page and the builder. Portfolios already made with it keep their look."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button
              variant="danger"
              loading={busy === 'delete'}
              onClick={async () => {
                const t = confirm
                await run('delete', () => deleteCustomTemplate(t.rowId), 'Template deleted')
                setConfirm(null)
              }}
            >
              <Trash2 size={14} /> Delete
            </Button>
          </>
        }
      />
    </div>
  )
}

function Badge({ children, tone }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm"
      style={tone === 'star' ? { background: '#FACC15', color: '#1a1400' } : { background: 'rgba(255,255,255,.92)', color: '#111' }}
    >
      {children}
    </span>
  )
}

function ColorDots({ colors }) {
  return (
    <span className="flex -space-x-1 shrink-0" aria-hidden="true">
      {[colors.bg, colors.primary, colors.accent].map((c, i) => (
        <span key={i} className="w-4 h-4 rounded-full" style={{ background: c, border: '1.5px solid var(--surface)', boxShadow: '0 0 0 1px var(--line)' }} />
      ))}
    </span>
  )
}

const HEX = /^#[0-9a-f]{6}$/i

function TemplateEditor({ template, onClose }) {
  const toast = useToast()
  const isNew = !template.custom
  const firstBase = BUILTIN_TEMPLATES[0]
  const [form, setForm] = useState(() =>
    isNew
      ? {
          name: '', blurb: '', baseId: firstBase.id, layout: firstBase.layout, style: firstBase.style,
          specialty: '', colors: { primary: firstBase.colors.primary, accent: firstBase.colors.accent, bg: firstBase.colors.bg },
        }
      : {
          name: template.name, blurb: template.blurb, baseId: template.baseId, layout: template.layout, style: template.style,
          specialty: template.bestFor?.[0] || '', colors: { primary: template.colors.primary, accent: template.colors.accent, bg: template.colors.bg },
        },
  )
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})

  const base = BUILTIN_TEMPLATES.find((b) => b.id === form.baseId) || firstBase
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const setColor = (k, v) => setForm((f) => ({ ...f, colors: { ...f.colors, [k]: v } }))

  function pickBase(id) {
    const b = BUILTIN_TEMPLATES.find((x) => x.id === id)
    if (!b) return
    // A new base brings its layout, style and colours; the name and text stay.
    set({ baseId: b.id, layout: b.layout, style: b.style, colors: { primary: b.colors.primary, accent: b.colors.accent, bg: b.colors.bg } })
  }

  async function save() {
    const e = {}
    if (!form.name.trim()) e.name = 'Give it a name'
    else if (BUILTIN_TEMPLATES.some((b) => b.name.toLowerCase() === form.name.trim().toLowerCase())) e.name = 'A built-in template already has that name'
    if (!form.blurb.trim()) e.blurb = 'One line about who it suits'
    for (const k of ['primary', 'accent', 'bg']) if (!HEX.test(form.colors[k])) e.colors = 'Colours must look like #1A2B3C'
    setErrors(e)
    if (Object.keys(e).length) return
    setSaving(true)
    try {
      if (isNew) await createCustomTemplate(form)
      else await updateCustomTemplate(template.rowId, form)
      toast(isNew ? 'Template added — it is live on the Templates page' : 'Template updated', 'success')
      onClose()
    } catch (err) {
      toast(err?.code === 'RULE_DENIED' ? 'Only the owner can change templates.' : 'Could not save — try again.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const previewColors = {
    primary: HEX.test(form.colors.primary) ? form.colors.primary : base.colors.primary,
    accent: HEX.test(form.colors.accent) ? form.colors.accent : base.colors.accent,
    bg: HEX.test(form.colors.bg) ? form.colors.bg : base.colors.bg,
  }

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={isNew ? 'New template' : `Edit “${template.name}”`}
      subtitle="Start from a template, then make the look your own. It appears for everyone as soon as you save."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={save}>{isNew ? <><Plus size={15} /> Add template</> : 'Save changes'}</Button>
        </>
      }
    >
      <div className="grid md:grid-cols-[1fr_1.1fr] gap-5">
        <div className="space-y-3.5 min-w-0">
          <Field label="Name" required error={errors.name}>
            <input className="input" value={form.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Nile Night" />
          </Field>
          <Field label="Short description" required error={errors.blurb} hint="Shown on the template card — who is it for?">
            <textarea className="input min-h-[72px]" value={form.blurb} maxLength={200} onChange={(e) => set({ blurb: e.target.value })} placeholder="Dark, calm and focused on projects. Made for back-end engineers." />
          </Field>
          <Field label="Start from" hint="Brings its sample content, layout and colours.">
            <select className="input" value={form.baseId} onChange={(e) => pickBase(e.target.value)}>
              {BUILTIN_TEMPLATES.map((b) => <option key={b.id} value={b.id}>{b.name} — {layoutName(b.layout)}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Layout">
              <select className="input" value={form.layout} onChange={(e) => set({ layout: e.target.value })}>
                {LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.name}{l.premium ? ' (Live Site)' : ''}</option>)}
              </select>
            </Field>
            <Field label="Style">
              <select className="input" value={form.style} onChange={(e) => set({ style: e.target.value })}>
                {STYLE_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Best for" optional>
            <select className="input" value={form.specialty} onChange={(e) => set({ specialty: e.target.value })}>
              <option value="">Any field</option>
              {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>

          <div>
            <span className="label">Colours</span>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.name}
                  onClick={() => set({ colors: { primary: p.primary, accent: p.accent, bg: p.bg } })}
                  className="rounded-full p-0.5 transition hover:scale-110"
                  style={{ border: '1px solid var(--line)' }}
                >
                  <ColorDots colors={p} />
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[['bg', 'Background'], ['primary', 'Text'], ['accent', 'Accent']].map(([k, label]) => (
                <label key={k} className="block">
                  <span className="text-[11px] muted">{label}</span>
                  <div className="flex items-center gap-1.5 mt-1 rounded-xl px-2 py-1.5" style={{ border: '1px solid var(--line)', background: 'var(--surface)' }}>
                    <input
                      type="color"
                      value={HEX.test(form.colors[k]) ? form.colors[k] : '#000000'}
                      onChange={(e) => setColor(k, e.target.value.toUpperCase())}
                      className="w-7 h-7 rounded-md cursor-pointer border-0 bg-transparent p-0 shrink-0"
                      aria-label={`${label} colour`}
                    />
                    <input
                      className="w-full bg-transparent text-[12px] font-mono outline-none min-w-0"
                      value={form.colors[k]}
                      onChange={(e) => setColor(k, e.target.value.trim())}
                      maxLength={7}
                      dir="ltr"
                    />
                  </div>
                </label>
              ))}
            </div>
            {errors.colors && <span className="block text-xs mt-1.5" style={{ color: 'var(--bad-ink)' }}>{errors.colors}</span>}
          </div>
        </div>

        <div className="min-w-0">
          <span className="label">Preview</span>
          <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid var(--line)' }}>
            <PreviewFrame style={{ height: 420 }}>
              <PortfolioPreview data={base.data} layout={form.layout} colors={previewColors} />
            </PreviewFrame>
          </div>
          <p className="text-[11.5px] muted mt-2 flex items-center gap-1.5">
            <FileText size={12} /> Sample text from “{base.name}”. People replace it with their own.
          </p>
        </div>
      </div>
    </Modal>
  )
}

/* ── Explore moderation ───────────────────────────────── */

function ExploreAdmin() {
  const toast = useToast()
  const { data: rows, loading } = useLiveShared('gallery', { order: '-updatedAt', limit: 500 })
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const all = rows || []
  const counts = {
    all: all.length,
    live: all.filter((r) => r.listed && !r.adminHidden).length,
    featured: all.filter((r) => r.featured).length,
    hidden: all.filter((r) => r.adminHidden).length,
  }
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return all
      .filter((r) =>
        filter === 'all' ? true
          : filter === 'live' ? r.listed && !r.adminHidden
            : filter === 'featured' ? r.featured
              : r.adminHidden,
      )
      .filter((r) => !needle || [r.name, r.title, r.slug, r.specialty].filter(Boolean).join(' ').toLowerCase().includes(needle))
  }, [all, q, filter])

  async function patch(r, change, msg) {
    setBusy(`${r.id}:${Object.keys(change)[0]}`)
    try {
      await db.updateShared('gallery', r.id, change)
      toast(msg, 'success')
    } catch (e) {
      toast(e?.code === 'RULE_DENIED' ? 'The database refused — run supabase/admin.sql first.' : 'Could not save — try again.', 'error')
    } finally {
      setBusy(null)
    }
  }

  async function remove(r) {
    setBusy('remove')
    try {
      await db.deleteShared('gallery', r.id)
      toast('Removed from Explore and its public link', 'success')
    } catch (e) {
      toast(e?.code === 'RULE_DENIED' ? 'The database refused — run supabase/admin.sql first.' : 'Could not remove — try again.', 'error')
    } finally {
      setBusy(null)
      setConfirm(null)
    }
  }

  function status(r) {
    if (r.adminHidden) return { label: 'Hidden by you', icon: EyeOff }
    if (!r.listed) return { label: 'Link only — owner did not list it', icon: ExternalLink }
    return { label: 'In Explore', icon: Compass }
  }

  return (
    <div className="animate-fade">
      <div className="grid gap-2.5 sm:grid-cols-[1fr_auto] mb-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 muted" />
          <input className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a name, a title, a link…" />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[['all', 'All'], ['live', 'In Explore'], ['featured', 'Featured'], ['hidden', 'Hidden']].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className="chip !py-1.5 !px-3 shrink-0"
              style={filter === id ? { background: 'var(--ink)', color: 'var(--surface)', borderColor: 'transparent' } : undefined}
            >
              {label} <span className="opacity-60">{counts[id]}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="text-[12px] muted mb-4 leading-relaxed max-w-3xl">
        Featured portfolios come first in Explore with a star. Hiding takes one out of Explore, but its own link keeps
        working. Removing takes it offline completely — its owner can publish again from the builder.
      </p>

      {loading ? (
        <div className="grid gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : shown.length === 0 ? (
        <Empty icon={Compass} title={all.length ? 'Nothing matches' : 'Nothing published yet'} body={all.length ? 'Try another filter or search.' : 'Published portfolios will show up here.'} />
      ) : (
        <ul className="card divide-y hairline overflow-hidden">
          {shown.map((r) => {
            const s = status(r)
            return (
              <li key={r.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 md:p-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-[88px] h-[58px] rounded-lg overflow-hidden shrink-0" style={{ border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
                    {r.data ? (
                      <PreviewFrame style={{ height: 58 }}>
                        <PortfolioPreview data={r.data} layout={r.layout || 'spotlight'} colors={r.colors} logo={r.logo} />
                      </PreviewFrame>
                    ) : (
                      <div className="w-full h-full grid place-items-center"><ExternalLink size={16} className="muted" /></div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold truncate flex items-center gap-1.5">
                      {r.featured && <Star size={13} fill="#FACC15" color="#CA8A04" className="shrink-0" />}
                      {r.name || r.slug}
                    </p>
                    <p className="text-[12px] muted truncate">{r.title || '—'}{r.specialty ? ` · ${r.specialty}` : ''}</p>
                    <p className="text-[11px] muted truncate flex items-center gap-1 mt-0.5">
                      <s.icon size={11} /> {s.label} · updated {timeAgo(r.updatedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <Button
                    variant="soft"
                    className="!min-h-[34px] !py-1 !px-3 text-xs"
                    loading={busy === `${r.id}:featured`}
                    onClick={() => patch(r, { featured: !r.featured }, r.featured ? 'No longer featured' : 'Featured — it now comes first in Explore')}
                  >
                    <Star size={13} fill={r.featured ? 'currentColor' : 'none'} /> {r.featured ? 'Unfeature' : 'Feature'}
                  </Button>
                  <Button
                    variant="soft"
                    className="!min-h-[34px] !py-1 !px-3 text-xs"
                    loading={busy === `${r.id}:adminHidden`}
                    onClick={() => patch(r, { adminHidden: !r.adminHidden }, r.adminHidden ? 'Back in Explore' : 'Hidden from Explore — its link still works')}
                  >
                    {r.adminHidden ? <Eye size={13} /> : <EyeOff size={13} />} {r.adminHidden ? 'Show' : 'Hide'}
                  </Button>
                  {r.slug && (
                    <a href={`#/p/${r.slug}`} target="_blank" rel="noreferrer" className="btn btn-ghost !min-h-[34px] !py-1 !px-2.5 text-xs" aria-label="Open">
                      <ExternalLink size={13} />
                    </a>
                  )}
                  <Button variant="ghost" className="!min-h-[34px] !py-1 !px-2.5 text-xs" onClick={() => setConfirm(r)} aria-label="Remove">
                    <Trash2 size={13} />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={`Remove “${confirm?.name || confirm?.slug}”?`}
        subtitle="It leaves Explore and its public link stops working. The owner's draft stays in their dashboard, and they can publish it again."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button variant="danger" loading={busy === 'remove'} onClick={() => remove(confirm)}><Trash2 size={14} /> Remove</Button>
          </>
        }
      />
    </div>
  )
}
