/**
 * AI — same API the app used on Whacka, now answered by the app's own server
 * function (/api/ai), which calls Google Gemini with the key kept on the server.
 *
 *   const { text, json, images } = await ai.run(prompt, { json: true, pdfs: [url], images: [url], image: true })
 *   const { text } = await ai.chat({ system, messages: [{ role: 'user', content: 'hi' }] })
 *
 * Errors carry .code: QUOTA_EXCEEDED (the AI's limit was reached), BAD_REQUEST,
 * PROVIDER_ERROR, TIMEOUT, NETWORK.
 */
import { apiFetch } from './supabase'

const AI_TIMEOUT_MS = 300_000

async function callAi(body) {
  try {
    return await apiFetch('/api/ai', body, { timeoutMs: AI_TIMEOUT_MS })
  } catch (e) {
    if (e && e.status === 429 && !e.code?.startsWith('QUOTA')) e.code = 'QUOTA_EXCEEDED'
    throw e
  }
}

export const ai = {
  async run(prompt, options = {}) {
    const data = await callAi({ mode: 'run', prompt, ...options })
    return { text: data.text || '', images: data.images || [], ...(options.json ? { json: data.json ?? null } : {}) }
  },

  async stream(prompt, options = {}) {
    const data = await callAi({ mode: 'run', prompt, ...options })
    const bytes = new TextEncoder().encode(typeof data.text === 'string' ? data.text : '')
    return new ReadableStream({
      start(controller) {
        if (bytes.length) controller.enqueue(bytes)
        controller.close()
      },
    })
  },

  async chat({ system, messages } = {}) {
    const data = await callAi({ mode: 'chat', system, messages })
    return { text: data.text || '' }
  },
}
