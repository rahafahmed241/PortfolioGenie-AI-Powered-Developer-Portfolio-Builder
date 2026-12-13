/**
 * Email — same API the app used on Whacka, sent by the app's own server function
 * (/api/email) through Resend. Optional: without RESEND_API_KEY on Vercel the
 * call throws EMAIL_NOT_CONFIGURED and the app goes on (messages are still saved).
 */
import { apiFetch } from './supabase'

export const email = {
  async send({ to, subject, body, idempotencyKey } = {}) {
    if (!to) throw Object.assign(new Error('email.send: "to" is required'), { code: 'BAD_REQUEST', status: 400 })
    return apiFetch('/api/email', { to, subject, body, idempotencyKey })
  },
}
