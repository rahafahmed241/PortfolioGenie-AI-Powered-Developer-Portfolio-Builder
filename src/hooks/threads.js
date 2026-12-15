/**
 * Conversations between a portfolio owner and the people who contact them.
 *
 * How a message is stored: the platform decides who may READ a shared row per
 * row (`visibleTo` names one audience, and that reader may then update it). A
 * conversation therefore keeps ONE copy per participant, each addressed to that
 * participant — its author / "read" / "my side" fields are already that
 * person's own, so nothing is filtered on the client and no one can read a
 * conversation they are not part of.
 *
 * Same `messages` collection as before, so older contact messages keep working
 * (they have no conversationId and render as one-way notes).
 */

import { db } from '../lib/db'
import { email } from '../lib/email'

export const MSG_GROUP = 'key:portfolio-contacts'

const APP_URL = (import.meta.env.VITE_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '')

/** Public link that opens one conversation in the dashboard. */
export function conversationLink(conversationId) {
  return `${APP_URL}/#/dashboard?thread=${encodeURIComponent(conversationId)}`
}

function uid(prefix) {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  } catch { /* fall through */ }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const newConversationId = () => uid('c')

/**
 * Write one message for both participants and email the recipient.
 *
 * @param {object} args
 * @param {string} args.conversationId
 * @param {object} args.portfolio {slug, name, ownerId, ownerName, ownerEmail}
 * @param {object} args.visitor   {id, name, email} — id empty when they have no account
 * @param {object} args.author    {side:'owner'|'visitor', id, name, email}
 * @param {string} args.body
 * @returns {Promise<{emailError: string|null, conversationId: string}>}
 */
export async function sendMessage({ conversationId, portfolio, visitor, author, body }) {
  const text = String(body || '').trim()
  if (!text) throw new Error('A message is required')
  if (!conversationId) throw new Error('A conversation is required')

  const ownerSide = {
    side: 'owner',
    id: portfolio?.ownerId || '',
    name: portfolio?.ownerName || 'The portfolio owner',
    email: portfolio?.ownerEmail || '',
  }
  const visitorSide = {
    side: 'visitor',
    id: visitor?.id || '',
    name: visitor?.name || 'A visitor',
    email: visitor?.email || '',
  }

  const isOwner = author.side === 'owner'
  const me = isOwner
    ? { ...ownerSide, id: author.id || ownerSide.id, name: author.name || ownerSide.name, email: author.email || ownerSide.email }
    : { ...visitorSide, id: author.id || visitorSide.id, name: author.name || visitorSide.name, email: author.email || visitorSide.email }
  const them = isOwner ? visitorSide : ownerSide

  const mid = uid('m')
  const base = {
    conversationId,
    portfolioSlug: portfolio?.slug || '',
    portfolioName: portfolio?.name || '',
    ownerId: ownerSide.id,
    ownerName: ownerSide.name,
    ownerEmail: ownerSide.email,
    visitorId: visitorSide.id,
    visitorName: visitorSide.name,
    visitorEmail: visitorSide.email,
    body: text,
    authorId: me.id || '',
    authorName: me.name,
    oneWay: !visitorSide.id,
  }

  // The writer's copy is already read; the recipient's copy starts unread.
  const mySide = me.side
  const mineRow = { ...base, mySide, authorIsMe: true, counterpartName: them.name, counterpartEmail: them.email, read: true }
  const theirRow = { ...base, mySide: them.side, authorIsMe: false, counterpartName: me.name, counterpartEmail: me.email, read: false }

  const writes = []
  if (isOwner) {
    if (me.id) writes.push(db.insertShared('messages', mineRow, `${conversationId}-${mid}-owner`, { groupId: MSG_GROUP, visibleTo: `user:${me.id}` }))
    if (visitorSide.id) writes.push(db.insertShared('messages', theirRow, `${conversationId}-${mid}-visitor`, { groupId: MSG_GROUP, visibleTo: `user:${visitorSide.id}` }))
  } else {
    if (ownerSide.id) writes.push(db.insertShared('messages', theirRow, `${conversationId}-${mid}-owner`, { groupId: MSG_GROUP, visibleTo: `user:${ownerSide.id}` }))
    if (visitorSide.id) writes.push(db.insertShared('messages', mineRow, `${conversationId}-${mid}-visitor`, { groupId: MSG_GROUP, visibleTo: `user:${visitorSide.id}` }))
  }

  const results = await Promise.allSettled(writes)
  if (results.length && results.every((r) => r.status === 'rejected')) throw results[0].reason

  // Email the other party. A failed email never loses the message.
  let emailError = null
  const to = them.email
  if (to) {
    const link = conversationLink(conversationId)
    const who = me.name || (isOwner ? 'The portfolio owner' : 'A visitor')
    const about = base.portfolioName ? ` about ${base.portfolioName}` : ''
    const lines = [
      `${who} sent you a message${about} on PortfolioGenie.`,
      '',
      text,
      '',
      them.side === 'owner'
        ? (visitorSide.id
          ? `Read it and reply in your dashboard: ${link}`
          : 'They contacted you from your portfolio page and have no PortfolioGenie account, so they cannot follow a conversation in a dashboard — this email is how they hear back. Your reply is saved in yours.')
        : (visitorSide.id
          ? `Read it and reply in your dashboard: ${link}`
          : 'You do not have a PortfolioGenie account, so answers reach you by email. Sign in before your next message and the whole conversation lives in your dashboard.'),
    ]
    try {
      await email.send({
        to,
        subject: isOwner ? `Reply from ${who}${about}` : `New message from ${who}${about}`,
        body: lines.join('\n'),
      })
    } catch (err) {
      // No email service on this server: the message is saved, nothing to report.
      if (!(err && err.code === 'EMAIL_NOT_CONFIGURED')) {
        emailError = (err && (err.code || err.message)) || 'EMAIL_FAILED'
      }
    }
  }

  return { emailError, conversationId }
}

/** Reply to an existing conversation, using the participants stored on it. */
export async function replyToConversation(convo, body, me = {}) {
  if (!convo || convo.legacy) throw new Error('This conversation cannot be replied to here')
  const isOwner = convo.mySide === 'owner'
  // Gaps are filled from the signed-in account: an owner whose portfolio has no
  // contact email still gets replies emailed to their account address.
  const ownerEmail = convo.ownerEmail || (isOwner ? me.email || '' : '')
  const ownerName = convo.ownerName || (isOwner ? me.name || '' : '')
  const visitorEmail = convo.visitorEmail || (!isOwner ? me.email || '' : '')
  const visitorName = convo.visitorName || (!isOwner ? me.name || '' : '')
  return sendMessage({
    conversationId: convo.conversationId,
    portfolio: { slug: convo.portfolioSlug, name: convo.portfolioName, ownerId: convo.ownerId, ownerName, ownerEmail },
    visitor: { id: convo.visitorId, name: visitorName, email: visitorEmail },
    author: isOwner
      ? { side: 'owner', id: convo.ownerId, name: ownerName, email: ownerEmail }
      : { side: 'visitor', id: convo.visitorId, name: visitorName, email: visitorEmail },
    body,
  })
}

/** Mark every unread message of a conversation as read — only my own copies. */
export async function markConversationRead(messages) {
  const unread = (messages || []).filter((r) => r && r.read === false && !r.authorIsMe)
  if (!unread.length) return 0
  const results = await Promise.allSettled(unread.map((r) => db.updateShared('messages', r.id, { read: true })))
  return results.filter((r) => r.status === 'fulfilled').length
}

function timeOf(row) {
  return Date.parse(row.createdAt || '') || 0
}

/**
 * Rows (already limited to what this account may read) → conversations.
 * Legacy contact messages have no conversationId: each is its own one-way note.
 */
export function groupConversations(rows) {
  const map = new Map()

  for (const row of rows || []) {
    if (!row) continue
    const legacy = !row.conversationId
    const key = legacy ? `legacy:${row.id}` : row.conversationId

    let convo = map.get(key)
    if (!convo) {
      convo = {
        id: key,
        conversationId: legacy ? '' : row.conversationId,
        legacy,
        portfolioName: row.portfolioName || '',
        portfolioSlug: row.portfolioSlug || '',
        counterpartName: row.counterpartName || row.fromName || 'Conversation',
        counterpartEmail: row.counterpartEmail || row.fromEmail || '',
        ownerId: row.ownerId || '',
        ownerName: row.ownerName || '',
        ownerEmail: row.ownerEmail || '',
        visitorId: row.visitorId || '',
        visitorName: row.visitorName || row.fromName || '',
        visitorEmail: row.visitorEmail || row.fromEmail || '',
        mySide: row.mySide || 'owner',
        oneWay: legacy ? true : !!row.oneWay,
        messages: [],
        unread: 0,
        lastAt: 0,
      }
      map.set(key, convo)
    }

    convo.messages.push({
      id: row.id,
      body: row.body || '',
      authorName: row.authorName || row.fromName || 'Someone',
      authorIsMe: legacy ? false : !!row.authorIsMe,
      read: !!row.read,
      createdAt: row.createdAt || '',
      at: timeOf(row),
    })

    convo.oneWay = convo.oneWay || (legacy ? true : !!row.oneWay)
  }

  const list = [...map.values()]
  for (const c of list) {
    c.messages.sort((a, b) => a.at - b.at)
    c.lastAt = c.messages.length ? c.messages[c.messages.length - 1].at : 0
    c.unread = c.messages.filter((m) => !m.authorIsMe && !m.read).length
    c.lastMessage = c.messages.length ? c.messages[c.messages.length - 1] : null
    // A conversation with no participant identity can only be answered by email.
    if (!c.conversationId) c.legacy = true
  }
  list.sort((a, b) => b.lastAt - a.lastAt)
  return list
}

export function formatStamp(iso) {
  const ms = typeof iso === 'number' ? iso : Date.parse(iso || '')
  if (!ms) return ''
  try {
    return new Date(ms).toLocaleString(undefined, {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return new Date(ms).toDateString()
  }
}

export function shrink(text, n = 90) {
  const s = String(text || '').replace(/\s+/g, ' ').trim()
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}
