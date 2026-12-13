/**
 * Database helper — same API the app used on Whacka, now on Supabase.
 *
 * Every collection lives in the `records` table (supabase/schema.sql):
 *   private calls  (insert / select / get / update / delete / upsert)  -> the signed-in person's own rows
 *   *Shared calls  (insertShared / selectShared / ...)                   -> rows other people may read,
 *                                                                          per options.visibleTo
 * Reads return flat rows: { ...data, id, createdAt, updatedAt, _createdBy }.
 * Who may read/write what is enforced by Postgres row-level security.
 */
import { supabase, toSdkError } from './supabase'
import { randomUuid } from './_uuid'
import { auth } from './auth'

const TABLE = 'records'
const DEFAULT_LIMIT = 200
const COLUMN_FIELDS = { id: 'id', createdAt: 'created_at', updatedAt: 'updated_at', _createdBy: 'owner_id' }

// ── change notices (useLive re-reads a collection after a write here) ──
const changeListeners = new Set()
export function onLocalChange(fn) {
  changeListeners.add(fn)
  return () => changeListeners.delete(fn)
}
function emitChange(collection) {
  for (const fn of changeListeners) {
    try { fn(collection) } catch { /* a listener never breaks a write */ }
  }
}

function currentUserId() {
  const u = auth.getCurrentUser()
  return u ? u.id : null
}

export function flatten(row) {
  if (!row) return null
  const data = row.data && typeof row.data === 'object' ? row.data : {}
  return {
    ...data,
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    _createdBy: row.owner_id || data._createdBy || null,
    ...(row.group_id ? { _groupId: row.group_id } : {}),
  }
}

/** Fields the app passes in a write that are really the row's own columns. */
function cleanData(data) {
  if (!data || typeof data !== 'object') return {}
  const out = { ...data }
  delete out.id
  delete out._createdBy
  delete out._groupId
  return out
}

function columnFor(field) {
  if (COLUMN_FIELDS[field]) return COLUMN_FIELDS[field]
  const parts = String(field).split('.')
  if (parts.length === 1) return `data->>${parts[0]}`
  return `data->${parts.slice(0, -1).join('->')}->>${parts[parts.length - 1]}`
}

function asText(v) {
  if (v === null || v === undefined) return v
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

function applyFilters(q, filters) {
  for (const [field, cond] of Object.entries(filters || {})) {
    const col = columnFor(field)
    if (cond === null) { q = q.is(col, null); continue }
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      for (const [op, val] of Object.entries(cond)) {
        if (op === 'gte') q = q.gte(col, asText(val))
        else if (op === 'gt') q = q.gt(col, asText(val))
        else if (op === 'lte') q = q.lte(col, asText(val))
        else if (op === 'lt') q = q.lt(col, asText(val))
        else if (op === 'ne') q = q.neq(col, asText(val))
        else if (op === 'in') q = q.in(col, (val || []).map(asText))
        else if (op === 'between' && Array.isArray(val)) q = q.gte(col, asText(val[0])).lte(col, asText(val[1]))
      }
      continue
    }
    q = q.eq(col, asText(cond))
  }
  return q
}

function applyOrder(q, order) {
  const list = Array.isArray(order) ? order : order ? [order] : ['createdAt']
  for (const o of list) {
    const desc = String(o).startsWith('-')
    const field = desc ? String(o).slice(1) : String(o)
    q = q.order(columnFor(field), { ascending: !desc, nullsFirst: false })
  }
  return q
}

function readArgs(filters, options) {
  // Some call sites pass (collection, options) with no filters.
  if (filters && typeof filters === 'object' && ('limit' in filters || 'order' in filters || 'offset' in filters) && options === undefined) {
    const { limit, order, offset, include, ...rest } = filters
    return { filters: rest, options: { limit, order, offset } }
  }
  return { filters: filters || {}, options: options || {} }
}

async function runSelect(collection, shared, filters, options = {}) {
  let q = supabase.from(TABLE).select('*').eq('collection', collection).eq('shared', shared)
  if (!shared) {
    const uid = currentUserId()
    if (!uid) return []
    q = q.eq('owner_id', uid)
  }
  q = applyFilters(q, filters)
  q = applyOrder(q, options.order)
  const limit = Math.max(1, Math.min(Number(options.limit) || DEFAULT_LIMIT, 1000))
  const offset = Math.max(0, Number(options.offset) || 0)
  q = q.range(offset, offset + limit - 1)
  const { data, error } = await q
  if (error) throw toSdkError(error, 'Data request failed')
  return (data || []).map(flatten)
}

async function runGet(collection, shared, id) {
  let q = supabase.from(TABLE).select('*').eq('collection', collection).eq('shared', shared).eq('id', String(id))
  if (!shared) {
    const uid = currentUserId()
    if (!uid) return null
    q = q.eq('owner_id', uid)
  }
  const { data, error } = await q.maybeSingle()
  if (error) throw toSdkError(error, 'Data request failed')
  return flatten(data)
}

function requireSignedIn(action) {
  if (!currentUserId()) {
    const err = new Error(`Sign in first — ${action} needs an account`)
    err.status = 401
    err.code = 'AUTH_REQUIRED'
    throw err
  }
}

async function runInsert(collection, shared, data, id, options = {}) {
  if (!shared) requireSignedIn('saving')
  const row = {
    collection,
    shared,
    id: id !== undefined && id !== null && id !== '' ? String(id) : randomUuid(),
    data: cleanData(data),
    visible_to: shared ? (options.visibleTo || 'public') : null,
    group_id: shared ? (options.groupId || null) : null,
  }
  const uid = currentUserId()
  row.owner_id = uid || null
  if (uid) row.data._createdBy = uid
  // A row addressed to someone else ('user:<their id>'), or a visitor's message, is saved
  // but not readable back by its writer — so that insert asks for nothing back.
  const readable = !!uid && !(String(row.visible_to || '').startsWith('user:') && row.visible_to !== `user:${uid}`)
  const { data: out, error } = readable
    ? await supabase.from(TABLE).insert(row).select('*').maybeSingle()
    : await supabase.from(TABLE).insert(row)
  if (error) {
    if (error.code === '23505') {
      const err = new Error('A record with this id already exists')
      err.status = 409
      err.code = 'CONFLICT'
      throw err
    }
    throw toSdkError(error, 'Could not save')
  }
  emitChange(collection)
  // A visitor's message is saved but not readable back by them — answer with what was sent.
  return flatten(out) || { ...row.data, id: row.id }
}

async function runUpdate(collection, shared, id, patch) {
  const { data, error } = await supabase.rpc('merge_record', {
    p_collection: collection,
    p_shared: shared,
    p_id: String(id),
    p_patch: cleanData(patch),
  })
  if (error) throw toSdkError(error, 'Could not save the change')
  const row = Array.isArray(data) ? data[0] : data
  if (!row) {
    const visible = await runGet(collection, shared, id).catch(() => null)
    const err = new Error(visible ? 'You may not change this record' : 'That record was not found')
    err.status = visible ? 403 : 404
    err.code = visible ? 'RULE_DENIED' : 'NOT_FOUND'
    throw err
  }
  emitChange(collection)
  return flatten(row)
}

async function runDelete(collection, shared, id) {
  let q = supabase.from(TABLE).delete().eq('collection', collection).eq('shared', shared).eq('id', String(id))
  if (!shared) {
    const uid = currentUserId()
    if (!uid) return false
    q = q.eq('owner_id', uid)
  }
  const { data, error } = await q.select('id')
  if (error) throw toSdkError(error, 'Could not delete')
  emitChange(collection)
  return Array.isArray(data) && data.length > 0
}

async function runUpsert(collection, shared, data, id, options = {}) {
  if (!id) throw new Error(`db.${shared ? 'upsertShared' : 'upsert'}() requires an id`)
  const existing = await runGet(collection, shared, id).catch(() => null)
  if (existing) return runUpdate(collection, shared, id, data)
  try {
    return await runInsert(collection, shared, data, id, options)
  } catch (e) {
    // Someone else's row with that id (we could not read it): report it plainly.
    if (e && e.status === 409) {
      const err = new Error('That id is already used by someone else')
      err.status = 403
      err.code = 'RULE_DENIED'
      throw err
    }
    throw e
  }
}

async function selectAllLoop(collection, shared, filters, options = {}) {
  const out = []
  const max = Number(options.max) || 20000
  let offset = 0
  for (;;) {
    const page = await runSelect(collection, shared, filters, { ...options, limit: 1000, offset })
    out.push(...page)
    if (page.length < 1000) break
    offset += 1000
    if (out.length > max) throw new Error(`More than ${max} rows — filter first`)
  }
  return out
}

function numberAt(row, field) {
  const v = String(field).split('.').reduce((o, k) => (o == null ? o : o[k]), row)
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

async function aggregate(collection, shared, field, filters, kind) {
  const rows = await selectAllLoop(collection, shared, filters)
  const nums = rows.map((r) => numberAt(r, field)).filter((n) => n !== null)
  if (kind === 'sum') return nums.reduce((a, b) => a + b, 0)
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null
}

async function groupRows(collection, shared, groupField, options = {}) {
  const rows = await selectAllLoop(collection, shared, options.filters || options.where || {})
  const keyOf = (r) => {
    if (typeof groupField === 'string') return r[groupField] ?? null
    const [unit, f] = Object.entries(groupField || {})[0] || []
    const d = r[f] ? new Date(r[f]) : null
    if (!d || Number.isNaN(d.getTime())) return null
    const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
    if (unit === 'month') return iso(d).slice(0, 7)
    if (unit === 'week') { const w = new Date(d); w.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(w) }
    return iso(d)
  }
  const map = new Map()
  for (const r of rows) {
    const k = keyOf(r)
    const g = map.get(k) || { key: k, count: 0, values: [] }
    g.count += 1
    if (options.field) { const n = numberAt(r, options.field); if (n !== null) g.values.push(n) }
    map.set(k, g)
  }
  const out = [...map.values()].map((g) => {
    const res = { key: g.key, count: g.count }
    if (options.agg && options.field) {
      const v = g.values
      if (options.agg === 'sum') res.value = v.reduce((a, b) => a + b, 0)
      else if (options.agg === 'avg') res.value = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
      else if (options.agg === 'min') res.value = v.length ? Math.min(...v) : null
      else if (options.agg === 'max') res.value = v.length ? Math.max(...v) : null
    }
    return res
  })
  const order = options.order || '-count'
  const desc = order.startsWith('-')
  const by = desc ? order.slice(1) : order
  out.sort((a, b) => ((a[by] > b[by] ? 1 : a[by] < b[by] ? -1 : 0) * (desc ? -1 : 1)))
  return out
}

function searchRows(rows, query) {
  const q = String(query || '').toLowerCase().trim()
  if (!q) return rows
  return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q))
}

function groupIdOf(groupIdOrOptions) {
  if (typeof groupIdOrOptions === 'string') return groupIdOrOptions
  return groupIdOrOptions && groupIdOrOptions.groupId
}

export const db = {
  // ── private (the signed-in person's own rows) ──
  async insert(collection, data, id, options) { return runInsert(collection, false, data, id, options) },
  async insertMany(collection, rows, options = {}) {
    const out = []
    for (const r of rows || []) out.push(await runUpsertOrInsert(collection, false, r, options))
    return out
  },
  async select(collection, filters, options) {
    const a = readArgs(filters, options)
    return runSelect(collection, false, a.filters, a.options)
  },
  async selectAll(collection, filters, options) {
    const a = readArgs(filters, options)
    return selectAllLoop(collection, false, a.filters, a.options)
  },
  async get(collection, id) { return runGet(collection, false, id) },
  async update(collection, id, data) { return runUpdate(collection, false, id, data) },
  async delete(collection, id) { return runDelete(collection, false, id) },
  async upsert(collection, data, id, options) { return runUpsert(collection, false, data, id, options) },
  async count(collection, filters = {}) { return (await selectAllLoop(collection, false, filters)).length },
  async sum(collection, field, filters = {}) { return aggregate(collection, false, field, filters, 'sum') },
  async avg(collection, field, filters = {}) { return aggregate(collection, false, field, filters, 'avg') },
  async groupBy(collection, groupField, options) { return groupRows(collection, false, groupField, options) },
  async search(collection, query, options = {}) { return searchRows(await selectAllLoop(collection, false, options.filters || {}), query) },
  async increment(collection, id, field, by = 1) {
    const row = await runGet(collection, false, id)
    return runUpdate(collection, false, id, { [field]: (Number(row && row[field]) || 0) + by })
  },

  // ── shared (rows other people may read) ──
  async insertShared(collection, data, id, options) { return runInsert(collection, true, data, id, options) },
  async insertManyShared(collection, rows, options = {}) {
    const out = []
    for (const r of rows || []) out.push(await runUpsertOrInsert(collection, true, r, options))
    return out
  },
  async selectShared(collection, filters, options) {
    const a = readArgs(filters, options)
    return runSelect(collection, true, a.filters, a.options)
  },
  async selectAllShared(collection, filters, options) {
    const a = readArgs(filters, options)
    return selectAllLoop(collection, true, a.filters, a.options)
  },
  async getShared(collection, id) { return runGet(collection, true, id) },
  async updateShared(collection, id, data) { return runUpdate(collection, true, id, data) },
  async deleteShared(collection, id) { return runDelete(collection, true, id) },
  async upsertShared(collection, data, id, groupIdOrOptions) {
    const opts = groupIdOrOptions && typeof groupIdOrOptions === 'object' ? groupIdOrOptions : { groupId: groupIdOf(groupIdOrOptions) }
    return runUpsert(collection, true, data, id, opts)
  },
  async countShared(collection, filters = {}) { return (await selectAllLoop(collection, true, filters)).length },
  async sumShared(collection, field, filters = {}) { return aggregate(collection, true, field, filters, 'sum') },
  async avgShared(collection, field, filters = {}) { return aggregate(collection, true, field, filters, 'avg') },
  async groupByShared(collection, groupField, options) { return groupRows(collection, true, groupField, options) },
  async searchShared(collection, query, options = {}) { return searchRows(await selectAllLoop(collection, true, options.filters || {}), query) },
  async incrementShared(collection, id, field, by = 1) {
    const row = await runGet(collection, true, id)
    return runUpdate(collection, true, id, { [field]: (Number(row && row[field]) || 0) + by })
  },
  async batch(ops) {
    const results = []
    for (const op of ops || []) {
      const shared = /Shared$/.test(op.action)
      if (/^insert/.test(op.action)) results.push(await runInsert(op.collection, shared, op.data, op.id, op))
      else if (/^update/.test(op.action)) results.push(await runUpdate(op.collection, shared, op.id, op.data))
      else if (/^increment/.test(op.action)) results.push(await (shared ? db.incrementShared : db.increment)(op.collection, op.id, op.field, op.by))
      else if (/^delete/.test(op.action)) results.push({ ok: true, deleted: await runDelete(op.collection, shared, op.id) })
    }
    return results
  },

  // ── live (useLive.js uses these) ──
  subscribe(collection, callback) { return subscribeTo(collection, callback) },
  subscribeShared(collection, callback) { return subscribeTo(collection, callback) },
}

async function runUpsertOrInsert(collection, shared, row, options) {
  const id = options.idField ? row[options.idField] : undefined
  if (id !== undefined) return runUpsert(collection, shared, row, id, options)
  return runInsert(collection, shared, row, undefined, options)
}

/** Calls back on any change to a collection: a write on this page, or a database change notice. */
function subscribeTo(collection, callback) {
  const offLocal = onLocalChange((c) => { if (c === collection) callback({ type: 'CHANGE', collection }) })
  let channel = null
  try {
    channel = supabase
      .channel(`records:${collection}:${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `collection=eq.${collection}` }, (payload) => {
        callback({ type: payload.eventType, collection, data: flatten(payload.new) })
      })
      .subscribe()
  } catch { channel = null }
  const stop = () => {
    offLocal()
    if (channel) supabase.removeChannel(channel).catch(() => {})
  }
  stop.unsubscribe = stop
  return stop
}
