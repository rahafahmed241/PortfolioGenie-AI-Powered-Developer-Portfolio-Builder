/**
 * PDF documents — same API the app used on Whacka.
 *   const file = await docs.pdfFromElement(el, { filename, size: 'A4', margin: '0', fit: 'page' })
 *   const file = await docs.pdf({ title, footer: { pageNumbers: true }, pages: [{ sections: [...] }] })
 *   await download.saveFile(file, 'name.pdf')
 *
 * The page is turned into one self-contained HTML sheet in the browser (print.js,
 * unchanged from Whacka), uploaded to storage, and rendered to PDF by the app's own
 * server function (/api/pdf, headless Chromium) — the same way Whacka did it.
 */
import { buildSheetHtml } from './print'
import { apiFetch } from './supabase'
import { uploadToPath } from './storage'
import { auth } from './auth'
import { randomUuid } from './_uuid'

const DOCS_TIMEOUT_MS = 150_000

async function renderHtml(html, options = {}, extra = {}) {
  const who = auth.getCurrentUser()?.id || 'visitor'
  const path = `uploads/${who}/render-${randomUuid()}.html`
  await uploadToPath(path, new Blob([html], { type: 'text/html' }), 'text/html')
  return apiFetch('/api/pdf', {
    htmlPath: path,
    filename: options.filename || 'document.pdf',
    ...extra,
  }, { timeoutMs: DOCS_TIMEOUT_MS })
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function section(s) {
  if (!s || typeof s !== 'object') return ''
  switch (s.type) {
    case 'cover':
      return `<section class="cover"><h1>${esc(s.title)}</h1>${s.subtitle ? `<p class="sub">${esc(s.subtitle)}</p>` : ''}${
        Array.isArray(s.meta) && s.meta.length
          ? `<dl class="meta">${s.meta.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join('')}</dl>`
          : ''}</section>`
    case 'heading': {
      const lvl = Math.min(Math.max(Number(s.level) || 2, 1), 4)
      return `<h${lvl}>${esc(s.text)}</h${lvl}>`
    }
    case 'paragraph': return `<p>${esc(s.text)}</p>`
    case 'list': {
      const tag = s.ordered ? 'ol' : 'ul'
      return `<${tag}>${(s.items || []).map((i) => `<li>${esc(typeof i === 'object' ? i.text : i)}</li>`).join('')}</${tag}>`
    }
    case 'quote': return `<blockquote>${esc(s.text)}${s.cite ? `<cite>${esc(s.cite)}</cite>` : ''}</blockquote>`
    case 'callout': return `<div class="callout">${s.title ? `<strong>${esc(s.title)}</strong> ` : ''}${esc(s.text)}</div>`
    case 'badge': return `<div><span class="badge" style="background:${esc(s.color || '#334155')}">${esc(s.text)}</span></div>`
    case 'divider': return '<hr/>'
    case 'spacer': return `<div style="height:${Number(s.size) || 16}px"></div>`
    case 'pageBreak': return '<div class="pb"></div>'
    case 'keyValue':
      return `<table class="kv">${(s.items || s.rows || []).map((r) => `<tr><th>${esc(r.label ?? r.key)}</th><td>${esc(r.value)}</td></tr>`).join('')}</table>`
    case 'kpiCards':
      return `<div class="kpis">${(s.cards || s.items || []).map((k) => `<div class="kpi"><div class="v">${esc(k.value)}</div><div class="l">${esc(k.label)}</div></div>`).join('')}</div>`
    case 'image':
      return s.url ? `<figure><img src="${esc(s.url)}"/>${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ''}</figure>` : ''
    case 'imageGrid':
      return `<div class="grid" style="grid-template-columns:repeat(${Number(s.columns) || 2},1fr)">${(s.images || []).map((i) => `<figure><img src="${esc(i.url)}"/>${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ''}</figure>`).join('')}</div>`
    case 'table': {
      const cols = s.columns || []
      const rows = s.rows || []
      return `<table class="t"><thead><tr>${cols.map((c) => `<th>${esc(c.header ?? c.key)}</th>`).join('')}</tr></thead><tbody>${
        rows.map((r) => `<tr>${cols.map((c, i) => `<td>${esc(Array.isArray(r) ? r[i] : r[c.key])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    }
    case 'signature':
      return `<div class="sig"><div class="line"></div><div>${esc(s.label || 'Signature')}${s.name ? ` — ${esc(s.name)}` : ''}${s.date ? ` · ${esc(s.date)}` : ''}</div></div>`
    default:
      return s.text ? `<p>${esc(s.text)}</p>` : ''
  }
}

function specToHtml(spec = {}) {
  const dir = spec.dir === 'rtl' ? 'rtl' : 'ltr'
  const pages = Array.isArray(spec.pages) ? spec.pages : [{ sections: spec.sections || [] }]
  const size = (pages[0] && pages[0].size) || 'A4'
  const orientation = (pages[0] && pages[0].orientation) || ''
  const body = pages.map((p, i) => `${i ? '<div class="pb"></div>' : ''}${(p.sections || []).map(section).join('\n')}`).join('\n')
  return `<!DOCTYPE html><html dir="${dir}"><head><meta charset="utf-8"><title>${esc(spec.title || 'Document')}</title><style>
@page { size: ${size} ${orientation}; margin: 18mm 16mm 20mm; }
* { box-sizing: border-box; }
body { font-family: -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Noto Sans Arabic', Arial, sans-serif; color: #0f172a; font-size: 11pt; line-height: 1.55; margin: 0; }
h1 { font-size: 26pt; margin: 0 0 8pt; line-height: 1.15; }
h2 { font-size: 15pt; margin: 18pt 0 6pt; padding-bottom: 4pt; border-bottom: 1px solid #e2e8f0; }
h3 { font-size: 12.5pt; margin: 14pt 0 4pt; }
p { margin: 0 0 8pt; }
ul, ol { margin: 0 0 10pt; padding-inline-start: 18pt; }
li { margin-bottom: 3pt; }
.cover { min-height: 230mm; display: flex; flex-direction: column; justify-content: center; }
.cover .sub { font-size: 13pt; color: #475569; margin-bottom: 24pt; }
.meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10pt; margin: 0; }
.meta div { border: 1px solid #e2e8f0; border-radius: 8pt; padding: 10pt; }
.meta dt { font-size: 9pt; color: #64748b; text-transform: uppercase; letter-spacing: .04em; }
.meta dd { margin: 2pt 0 0; font-size: 15pt; font-weight: 700; }
.callout { background: #f1f5f9; border-inline-start: 4px solid #6366f1; padding: 10pt 12pt; border-radius: 6pt; margin: 8pt 0 12pt; }
.badge { display: inline-block; color: #fff; font-size: 8.5pt; font-weight: 700; letter-spacing: .05em; padding: 2pt 8pt; border-radius: 999px; margin: 10pt 0 4pt; }
blockquote { margin: 8pt 0; padding: 6pt 12pt; border-inline-start: 3px solid #cbd5e1; color: #334155; }
blockquote cite { display: block; font-size: 9pt; color: #64748b; margin-top: 4pt; }
table.t { width: 100%; border-collapse: collapse; margin: 6pt 0 12pt; font-size: 10pt; }
table.t th { text-align: start; background: #f8fafc; border-bottom: 1.5px solid #cbd5e1; padding: 6pt; }
table.t td { border-bottom: 1px solid #e2e8f0; padding: 6pt; vertical-align: top; }
table.t tr { page-break-inside: avoid; }
table.kv th { text-align: start; color: #64748b; font-weight: 600; padding: 3pt 12pt 3pt 0; }
.kpis { display: flex; gap: 10pt; margin: 8pt 0 12pt; }
.kpi { flex: 1; border: 1px solid #e2e8f0; border-radius: 8pt; padding: 10pt; }
.kpi .v { font-size: 18pt; font-weight: 700; } .kpi .l { font-size: 9pt; color: #64748b; }
figure { margin: 8pt 0; } figure img { max-width: 100%; border-radius: 6pt; } figcaption { font-size: 9pt; color: #64748b; }
.grid { display: grid; gap: 10pt; }
.sig { margin-top: 30pt; } .sig .line { border-bottom: 1px solid #0f172a; width: 60mm; height: 30pt; }
hr { border: 0; border-top: 1px solid #e2e8f0; margin: 12pt 0; }
.pb { page-break-after: always; break-after: page; height: 0; }
</style></head><body>${body}</body></html>`
}

export const docs = {
  pdf: async (spec, options = {}) => renderHtml(specToHtml(spec), options, {
    pageNumbers: !!(spec && spec.footer && spec.footer.pageNumbers),
  }),

  pdfFromElement: async (elOrRef, options = {}) => renderHtml(await buildSheetHtml(elOrRef, options), options),

  pptx: async () => { throw Object.assign(new Error('PowerPoint export is not available'), { code: 'BAD_REQUEST', status: 400 }) },
  docx: async () => { throw Object.assign(new Error('Word export is not available'), { code: 'BAD_REQUEST', status: 400 }) },
  xlsx: async () => { throw Object.assign(new Error('Excel export is not available'), { code: 'BAD_REQUEST', status: 400 }) },
}
