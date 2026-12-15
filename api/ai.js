// /api/ai — the app's AI, answered by Google Gemini. The key (GEMINI_API_KEY)
// stays on the server. Requests from src/lib/ai.js (ai.run / ai.chat):
//   { mode: 'run', prompt, json?, images?: [url], pdfs?: [url], csvs?: [url], csvText?, image?: true, aspectRatio? }
//   { mode: 'chat', system, messages: [{ role: 'user'|'assistant', content }] }
// Answer: { text, json?, images: [url] }
import { randomUUID } from 'node:crypto'
import { admin, body, fail, send, httpError, onlyPost, rateLimit, clientIp, publicUrl, FILES_BUCKET, caller } from './_lib.js'

const API = 'https://generativelanguage.googleapis.com/v1beta/models'
// Lite models first: they answer in seconds, so a request finishes well inside the
// server's time limit even when a model is busy and the next one is tried.
const TEXT_MODELS = [process.env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash'].filter(Boolean)
// The builder's assistant answers short requests: the lighter model is quicker and less busy.
const CHAT_MODELS = [process.env.GEMINI_CHAT_MODEL, 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash'].filter(Boolean)
const IMAGE_MODELS = [process.env.GEMINI_IMAGE_MODEL, 'gemini-3.1-flash-image', 'gemini-2.5-flash-image'].filter(Boolean)
const MAX_FILE_BYTES = 20 * 1024 * 1024

async function fetchFile(url, kind) {
  let u
  try { u = new URL(url) } catch { throw httpError(400, 'BAD_REQUEST', `Not a valid ${kind} URL`) }
  if (u.protocol !== 'https:') throw httpError(400, 'BAD_REQUEST', `The ${kind} must be an https URL`)
  const r = await fetch(u, { redirect: 'follow' })
  if (!r.ok) throw httpError(400, 'BAD_REQUEST', `Could not read the ${kind} (${r.status})`)
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length > MAX_FILE_BYTES) throw httpError(413, 'PAYLOAD_TOO_LARGE', `The ${kind} is larger than 20 MB`)
  const type = (r.headers.get('content-type') || '').split(';')[0].trim()
  return { buf, type }
}

function guessImageType(type, url) {
  if (type && type.startsWith('image/')) return type
  const ext = String(url).split('?')[0].split('.').pop().toLowerCase()
  return { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }[ext] || 'image/jpeg'
}

function parseJson(text) {
  if (typeof text !== 'string') return null
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim()
  try { return JSON.parse(t) } catch { /* try the first JSON block */ }
  const start = t.search(/[[{]/)
  if (start < 0) return null
  for (let end = t.length; end > start; end -= 1) {
    const ch = t[end - 1]
    if (ch !== '}' && ch !== ']') continue
    try { return JSON.parse(t.slice(start, end)) } catch { /* keep looking */ }
  }
  return null
}

// More than one key may be set (GEMINI_API_KEY, GEMINI_API_KEY_2, GEMINI_API_KEY_3).
// Free quotas are counted per Google project, so a key from a second project adds room.
function geminiKeys() {
  return [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2, process.env.GEMINI_API_KEY_3]
    .map((k) => String(k || '').trim())
    .filter(Boolean)
}

// The whole AI request must end before Vercel stops the function (about a minute).
const BUDGET_MS = 52_000

async function callGemini(models, payload) {
  const started = Date.now()
  const left = () => BUDGET_MS - (Date.now() - started)
  const keys = geminiKeys()
  if (!keys.length) throw httpError(503, 'AI_NOT_CONFIGURED', 'The AI is not set up yet: add GEMINI_API_KEY in Vercel → Settings → Environment Variables')
  let last = null
  for (const model of models) {
    modelLoop:
    for (const key of keys) {
      // A busy model (5xx, "high demand") gets one more try, then the next key or model is used.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (left() < 4000) throw last || httpError(504, 'TIMEOUT', 'The AI took too long to answer')
        let r
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), Math.max(3000, Math.min(30_000, left() - 1500)))
        try {
          r = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify(payload),
            signal: ctrl.signal,
          })
        } catch (e) {
          clearTimeout(timer)
          // One slow model: move on to the next while there is time, else give up cleanly.
          if (e && e.name === 'AbortError') { last = httpError(504, 'TIMEOUT', 'The AI took too long to answer'); break modelLoop }
          last = httpError(502, 'PROVIDER_UNAVAILABLE', 'The AI could not be reached')
          await new Promise((ok) => setTimeout(ok, 1200))
          continue
        }
        clearTimeout(timer)
        const json = await r.json().catch(() => ({}))
        if (r.ok) return json
        const msg = (json.error && json.error.message) || `AI error ${r.status}`
        // Model name not offered, or retired for this key: try the next model.
        if (r.status === 404 || /no longer available|not found|is not supported|deprecated/i.test(msg)) { last = httpError(502, 'PROVIDER_ERROR', msg); break modelLoop }
        // A free API key has no allowance at all for image models (limit: 0): say so plainly.
        if (r.status === 429 && /limit:\s*0\b/.test(msg)) { last = httpError(403, 'IMAGE_MODEL_UNAVAILABLE', 'This AI model is not included in the current API plan'); break }
        // This key's allowance for this model is used up: the next key, then the next model.
        if (r.status === 429) { if (!last || last.code !== 'IMAGE_MODEL_UNAVAILABLE') last = httpError(429, 'QUOTA_EXCEEDED', 'The AI usage limit was reached for now — try again in a minute.'); break }
        // A key that is wrong or expired: try the next key instead of stopping.
        if ((r.status === 400 || r.status === 401) && /api key|api_key|credential|unauthenticated/i.test(msg)) { last = httpError(502, 'PROVIDER_ERROR', `The AI key was refused: ${msg}`); break }
        if (r.status === 400) throw httpError(400, 'BAD_REQUEST', msg)
        if (r.status === 403) { last = httpError(502, 'PROVIDER_ERROR', `The AI key was refused: ${msg}`); break }
        last = httpError(502, 'PROVIDER_UNAVAILABLE', msg)
        if (attempt === 0) await new Promise((ok) => setTimeout(ok, 1500))
      }
    }
  }
  throw last || httpError(502, 'PROVIDER_ERROR', 'No AI model answered')
}

function partsOf(result) {
  const cand = result && result.candidates && result.candidates[0]
  if (!cand) {
    const why = result && result.promptFeedback && result.promptFeedback.blockReason
    throw httpError(400, 'BAD_REQUEST', why ? `The AI refused this request (${why})` : 'The AI gave no answer')
  }
  return (cand.content && cand.content.parts) || []
}

async function saveImage(part) {
  const data = part.inlineData || part.inline_data
  const mime = data.mimeType || data.mime_type || 'image/png'
  const ext = mime.includes('jpeg') ? 'jpg' : mime.split('/')[1] || 'png'
  const path = `ai/${randomUUID()}.${ext}`
  const { error } = await admin().storage.from(FILES_BUCKET).upload(path, Buffer.from(data.data, 'base64'), { contentType: mime })
  if (error) throw httpError(500, 'SERVER_ERROR', `Could not store the image: ${error.message}`)
  return publicUrl(path)
}

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return
  try {
    const b = body(req)
    const me = await caller(req).catch(() => null)
    rateLimit(`ai:${me ? me.id : clientIp(req)}`, me ? 40 : 15, 60_000)

    if (b.mode === 'chat') {
      const messages = Array.isArray(b.messages) ? b.messages.slice(-40) : []
      if (!messages.length) throw httpError(400, 'BAD_REQUEST', 'messages is required')
      const payload = {
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] })),
        ...(b.system ? { systemInstruction: { parts: [{ text: String(b.system) }] } } : {}),
      }
      const parts = partsOf(await callGemini(CHAT_MODELS, payload))
      return send(res, 200, { text: parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('') })
    }

    const prompt = String(b.prompt || '')
    if (!prompt.trim()) throw httpError(400, 'BAD_REQUEST', 'prompt is required')
    const parts = [{ text: prompt }]

    for (const url of (b.images || []).slice(0, 8)) {
      const f = await fetchFile(url, 'image')
      parts.push({ inlineData: { mimeType: guessImageType(f.type, url), data: f.buf.toString('base64') } })
    }
    for (const url of (b.pdfs || []).slice(0, 4)) {
      const f = await fetchFile(url, 'PDF')
      parts.push({ inlineData: { mimeType: 'application/pdf', data: f.buf.toString('base64') } })
    }
    for (const url of (b.csvs || []).slice(0, 4)) {
      const f = await fetchFile(url, 'CSV')
      parts.push({ text: `\n\nCSV DATA (${url}):\n${f.buf.toString('utf8').slice(0, 200_000)}` })
    }
    if (b.csvText) parts.push({ text: `\n\nCSV DATA:\n${String(b.csvText).slice(0, 200_000)}` })

    if (b.image) {
      const payload = {
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
          ...(b.aspectRatio ? { imageConfig: { aspectRatio: String(b.aspectRatio) } } : {}),
        },
      }
      const out = partsOf(await callGemini(IMAGE_MODELS, payload))
      const images = []
      for (const p of out) if (p.inlineData || p.inline_data) images.push(await saveImage(p))
      if (!images.length) throw httpError(502, 'PROVIDER_ERROR', 'The AI did not return an image')
      return send(res, 200, { text: out.filter((p) => p.text).map((p) => p.text).join(''), images })
    }

    const payload = {
      contents: [{ role: 'user', parts }],
      ...(b.json ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
    }
    const out = partsOf(await callGemini(TEXT_MODELS, payload))
    const text = out.filter((p) => p.text && !p.thought).map((p) => p.text).join('')
    return send(res, 200, { text, images: [], ...(b.json ? { json: parseJson(text) } : {}) })
  } catch (err) {
    fail(res, err)
  }
}
