// /api/admin — numbers for the owner's admin panel. Owner only.
// Counts only: it never sends anyone's portfolio text or message content.
import { admin, body, caller, fail, send, httpError, isOwner, handleOf, onlyPost } from './_lib.js'

const DAY = 86_400_000

function dayKey(d) {
  return new Date(d).toISOString().slice(0, 10)
}

async function allUsers() {
  const out = []
  for (let page = 1; page < 50; page += 1) {
    const { data, error } = await admin().auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw httpError(500, 'SERVER_ERROR', error.message)
    out.push(...data.users)
    if (data.users.length < 1000) break
  }
  return out
}

async function rowsOf(collection, columns) {
  const out = []
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await admin()
      .from('records')
      .select(columns)
      .eq('collection', collection)
      .range(from, from + 999)
    if (error) throw httpError(500, 'SERVER_ERROR', error.message)
    out.push(...data)
    if (data.length < 1000) break
  }
  return out
}

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return
  try {
    const me = await caller(req)
    if (!me) throw httpError(401, 'AUTH_REQUIRED', 'Sign in first')
    if (!isOwner(me)) throw httpError(403, 'FORBIDDEN', 'Only the app owner can open the admin panel')
    const b = body(req)
    if (b.action !== 'overview') throw httpError(400, 'BAD_REQUEST', `Unknown action: ${b.action}`)

    const now = Date.now()
    const [users, portfolios, gallery, messages] = await Promise.all([
      allUsers(),
      rowsOf('portfolios', 'id, created_at, layout:data->>layout, published:data->>published'),
      rowsOf('gallery', 'id, created_at, updated_at, name:data->>name, title:data->>title, listed:data->>listed, hidden:data->>adminHidden, featured:data->>featured'),
      rowsOf('messages', 'id, created_at'),
    ])

    // Each message is stored once per person in the conversation ("…-owner" / "…-visitor").
    const messageIds = new Set(messages.map((m) => String(m.id).replace(/-(owner|visitor)$/, '')))
    const messages7d = new Set(
      messages.filter((m) => now - new Date(m.created_at) < 7 * DAY).map((m) => String(m.id).replace(/-(owner|visitor)$/, '')),
    )

    const days = []
    for (let i = 13; i >= 0; i -= 1) days.push(dayKey(now - i * DAY))
    const perDay = Object.fromEntries(days.map((d) => [d, 0]))
    for (const u of users) {
      const k = dayKey(u.created_at)
      if (k in perDay) perDay[k] += 1
    }

    const layoutCounts = {}
    for (const p of portfolios) {
      const l = p.layout || 'spotlight'
      layoutCounts[l] = (layoutCounts[l] || 0) + 1
    }

    const inExplore = gallery.filter((g) => g.listed === 'true' && g.hidden !== 'true')

    send(res, 200, {
      totals: {
        users: users.length,
        users7d: users.filter((u) => now - new Date(u.created_at) < 7 * DAY).length,
        portfolios: portfolios.length,
        published: gallery.length,
        inExplore: inExplore.length,
        hiddenByAdmin: gallery.filter((g) => g.hidden === 'true').length,
        featured: gallery.filter((g) => g.featured === 'true').length,
        messages: messageIds.size,
        messages7d: messages7d.size,
      },
      signupsByDay: days.map((d) => ({ date: d, count: perDay[d] })),
      layouts: Object.entries(layoutCounts)
        .map(([layout, count]) => ({ layout, count }))
        .sort((a, c) => c.count - a.count),
      recentUsers: users
        .slice()
        .sort((a, c) => String(c.created_at).localeCompare(String(a.created_at)))
        .slice(0, 6)
        .map((u) => ({
          id: u.id,
          handle: handleOf(u),
          displayName: (u.user_metadata && u.user_metadata.displayName) || handleOf(u),
          joinedAt: u.created_at,
          lastLoginAt: u.last_sign_in_at || null,
          owner: isOwner(u),
        })),
      recentPublished: gallery
        .slice()
        .sort((a, c) => String(c.updated_at).localeCompare(String(a.updated_at)))
        .slice(0, 5)
        .map((g) => ({ slug: g.id, name: g.name, title: g.title, updatedAt: g.updated_at, hidden: g.hidden === 'true' })),
      generatedAt: new Date(now).toISOString(),
    })
  } catch (err) {
    fail(res, err)
  }
}
