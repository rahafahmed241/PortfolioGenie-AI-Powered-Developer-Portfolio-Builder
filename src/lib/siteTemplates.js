/**
 * Site templates: the owner's choices from the admin panel, applied to the one
 * shared TEMPLATES list, so the Templates page, the builder's template shelf and
 * ?template=<id> links all show the same set.
 *
 *   site_settings / 'templates' -> { hidden: [templateId], featured: [templateId] }
 *   site_templates / <id>       -> { name, blurb, baseId, layout, style, specialty, colors }
 *
 * A custom template takes its sample content from the template it starts from
 * (baseId), and its own name, layout, style and colours.
 */
import { TEMPLATES, isPremiumLayout } from '../data/templates'
import { db } from './db'

/** Every built-in website template, as shipped (before any owner change). */
export const BUILTIN_TEMPLATES = TEMPLATES.slice()

const CACHE_KEY = 'portfoliogenie-site-templates-v1'
const SETTINGS = 'site_settings'
const CUSTOM = 'site_templates'
const EMPTY = { settings: { hidden: [], featured: [] }, custom: [] }

let state = EMPTY
const listeners = new Set()

export const customTemplateId = (rowId) => `c-${rowId}`

export function customToTemplate(c) {
  const base = BUILTIN_TEMPLATES.find((t) => t.id === c.baseId) || BUILTIN_TEMPLATES[0]
  const layout = c.layout || base.layout
  const premium = isPremiumLayout(layout)
  const id = customTemplateId(c.id)
  return {
    ...base,
    id,
    name: c.name || 'Untitled template',
    blurb: c.blurb || base.blurb,
    style: c.style || base.style,
    layout,
    colors: {
      id,
      name: c.name || 'Custom',
      primary: c.colors?.primary || base.colors.primary,
      accent: c.colors?.accent || base.colors.accent,
      bg: c.colors?.bg || base.colors.bg,
    },
    kind: premium ? 'live' : 'static',
    premium,
    bestFor: c.specialty ? [c.specialty] : [],
    custom: true,
    rowId: c.id,
    baseId: base.id,
    data: base.data,
  }
}

/** All templates the owner manages, hidden ones included, with their flags. */
export function allManagedTemplates(s = state) {
  const hidden = new Set(s.settings.hidden || [])
  const featured = s.settings.featured || []
  return [...BUILTIN_TEMPLATES, ...s.custom.map(customToTemplate)].map((t) => ({
    ...t,
    hidden: hidden.has(t.id),
    featured: featured.includes(t.id),
  }))
}

function apply(s) {
  const featured = s.settings.featured || []
  const visible = allManagedTemplates(s).filter((t) => !t.hidden)
  // Featured first (in the order they were featured), the rest keep their order.
  visible.sort((a, b) => {
    const fa = featured.indexOf(a.id)
    const fb = featured.indexOf(b.id)
    if (fa === -1 && fb === -1) return 0
    if (fa === -1) return 1
    if (fb === -1) return -1
    return fa - fb
  })
  TEMPLATES.splice(0, TEMPLATES.length, ...visible)
}

function setState(next, { cache = true } = {}) {
  state = {
    settings: {
      hidden: Array.isArray(next?.settings?.hidden) ? next.settings.hidden : [],
      featured: Array.isArray(next?.settings?.featured) ? next.settings.featured : [],
    },
    custom: Array.isArray(next?.custom) ? next.custom : [],
  }
  apply(state)
  if (cache) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(state)) } catch { /* private mode */ }
  }
  for (const fn of listeners) {
    try { fn(state) } catch { /* a listener never breaks the list */ }
  }
}

async function fetchState() {
  const [settings, custom] = await Promise.all([
    db.getShared(SETTINGS, 'templates').catch(() => null),
    db.selectShared(CUSTOM, {}, { order: 'createdAt', limit: 200 }).catch(() => []),
  ])
  return {
    settings: { hidden: settings?.hidden || [], featured: settings?.featured || [] },
    custom: (custom || []).map((r) => ({
      id: r.id, name: r.name, blurb: r.blurb, baseId: r.baseId, layout: r.layout,
      style: r.style, specialty: r.specialty, colors: r.colors, createdAt: r.createdAt,
    })),
  }
}

/**
 * Called once before the app first renders. Uses the last saved copy at once when
 * there is one (and refreshes it in the background); the very first visit waits
 * for the database, at most ~2.5 s.
 */
export async function loadSiteTemplates() {
  let cached = null
  try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') } catch { cached = null }
  if (cached) {
    setState(cached, { cache: false })
    fetchState().then((s) => setState(s)).catch(() => {})
    return
  }
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 2500))
  const fresh = await Promise.race([fetchState().catch(() => null), timeout])
  if (fresh) setState(fresh)
  else fetchState().then((s) => setState(s)).catch(() => {})
}

export function onSiteTemplatesChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function siteTemplatesState() {
  return state
}

export async function refreshSiteTemplates() {
  setState(await fetchState())
  return state
}

// ── owner actions (the database refuses them for anyone else) ──

async function saveSettings(settings) {
  await db.upsertShared(SETTINGS, settings, 'templates', { visibleTo: 'public' })
  return refreshSiteTemplates()
}

export async function setTemplateHidden(id, hidden) {
  const s = state.settings
  const next = new Set(s.hidden)
  if (hidden) next.add(id)
  else next.delete(id)
  return saveSettings({ hidden: [...next], featured: s.featured.filter((f) => !(hidden && f === id)) })
}

export async function setTemplateFeatured(id, featured) {
  const s = state.settings
  const list = s.featured.filter((f) => f !== id)
  if (featured) list.push(id)
  return saveSettings({ hidden: s.hidden.filter((h) => !(featured && h === id)), featured: list })
}

function cleanCustom(c) {
  return {
    name: String(c.name || '').trim().slice(0, 40),
    blurb: String(c.blurb || '').trim().slice(0, 200),
    baseId: c.baseId,
    layout: c.layout,
    style: c.style,
    specialty: c.specialty || '',
    colors: { primary: c.colors.primary, accent: c.colors.accent, bg: c.colors.bg },
  }
}

export async function createCustomTemplate(c) {
  await db.insertShared(CUSTOM, cleanCustom(c), undefined, { visibleTo: 'public' })
  return refreshSiteTemplates()
}

export async function updateCustomTemplate(rowId, c) {
  await db.updateShared(CUSTOM, rowId, cleanCustom(c))
  return refreshSiteTemplates()
}

export async function deleteCustomTemplate(rowId) {
  const id = customTemplateId(rowId)
  await db.deleteShared(CUSTOM, rowId)
  const s = state.settings
  if (s.hidden.includes(id) || s.featured.includes(id)) {
    await db.upsertShared(SETTINGS, {
      hidden: s.hidden.filter((h) => h !== id),
      featured: s.featured.filter((f) => f !== id),
    }, 'templates', { visibleTo: 'public' })
  }
  return refreshSiteTemplates()
}
