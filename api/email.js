// /api/email — emails a portfolio owner (or a visitor) about a new message,
// through Resend (https://resend.com). Optional: without RESEND_API_KEY it answers
// EMAIL_NOT_CONFIGURED and the app carries on (the message itself is already saved).
//   { to, subject, body }
import { admin, body, caller, fail, send, httpError, onlyPost, rateLimit, clientIp } from './_lib.js'

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/

/** A visitor without an account may only email someone who owns a portfolio here. */
async function isKnownRecipient(to) {
  const addr = to.toLowerCase()
  const { data } = await admin()
    .from('records')
    .select('id')
    .eq('shared', true)
    .in('collection', ['profiles', 'gallery'])
    .or(`data->>email.ilike.${addr},data->>ownerEmail.ilike.${addr}`)
    .limit(1)
  return Array.isArray(data) && data.length > 0
}

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return
  try {
    const b = body(req)
    const to = String(b.to || '').trim()
    if (!EMAIL_RE.test(to)) throw httpError(400, 'BAD_REQUEST', 'That email address does not look right')
    const me = await caller(req).catch(() => null)
    rateLimit(`email:${me ? me.id : clientIp(req)}`, me ? 20 : 5, 10 * 60_000)

    const key = process.env.RESEND_API_KEY
    const from = process.env.EMAIL_FROM || 'PortfolioGenie <onboarding@resend.dev>'
    if (!key) throw httpError(503, 'EMAIL_NOT_CONFIGURED', 'Email is not set up on this server')
    if (!me && !(await isKnownRecipient(to))) throw httpError(403, 'FORBIDDEN', 'This address can not be emailed from here')

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        subject: String(b.subject || 'A message from PortfolioGenie').slice(0, 200),
        text: String(b.body || '').slice(0, 20_000),
      }),
    })
    const out = await r.json().catch(() => ({}))
    if (!r.ok) throw httpError(502, 'EMAIL_FAILED', out.message || `Email failed (${r.status})`)
    send(res, 200, { ok: true, id: out.id })
  } catch (err) {
    fail(res, err)
  }
}
