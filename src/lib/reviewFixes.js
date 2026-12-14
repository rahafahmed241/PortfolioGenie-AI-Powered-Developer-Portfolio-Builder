/**
 * "Fix it for me" on an existing portfolio: the AI reads the review and the
 * portfolio's current content, and proposes concrete edits to fields that already
 * exist. The person ticks the ones they want; the builder applies them (with Undo).
 *
 * A change: { target, label, before, after, why }
 *   target: 'title' | 'bio' | 'skills' | 'location'
 *         | 'project:<key>:name' | 'project:<key>:description' | 'project:<key>:tech'
 *         | 'experience:<key>:role' | 'experience:<key>:description'
 *   <key> is the item's id, or '#<index>' when it has none.
 */

import { LAYOUTS, PALETTES, isPremiumLayout } from '../data/templates'

const keyOf = (item, i) => (item && item.id ? String(item.id) : `#${i}`)

/* ── colour maths (WCAG 2.2 relative luminance + contrast ratio) ── */

function hexRgb(hex) {
  const h = String(hex || '').replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  if (!/^[0-9a-f]{6}$/i.test(full)) return null
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
}

function luminance(hex) {
  const rgb = hexRgb(hex)
  if (!rgb) return null
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a, b) {
  const la = luminance(a)
  const lb = luminance(b)
  if (la === null || lb === null) return null
  return Math.round(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)) * 100) / 100
}

const isDark = (bg) => (luminance(bg) ?? 1) < 0.2

/** The design choices that fit this portfolio: layouts of the same kind, palettes with their contrast. */
export function designOptions(row = {}) {
  const layout = row.layout || 'spotlight'
  const premium = isPremiumLayout(layout)
  const colors = row.colors || {}
  return {
    layout,
    colors,
    textContrast: contrastRatio(colors.primary, colors.bg),
    layouts: LAYOUTS.filter((l) => !!l.premium === premium),
    palettes: PALETTES.map((p) => ({
      ...p,
      text: contrastRatio(p.primary, p.bg),
      accentContrast: contrastRatio(p.accent, p.bg),
    })),
  }
}

/** Every field the AI may improve, with its current value. */
export function editableFields(data = {}) {
  const out = {}
  if (data.title !== undefined) out.title = data.title || ''
  out.bio = data.bio || ''
  out.skills = Array.isArray(data.skills) ? data.skills : []
  ;(data.projects || []).forEach((p, i) => {
    const k = keyOf(p, i)
    out[`project:${k}:name`] = p.name || ''
    out[`project:${k}:description`] = p.description || ''
    out[`project:${k}:tech`] = Array.isArray(p.tech) ? p.tech : []
  })
  ;(data.experience || []).forEach((e, i) => {
    const k = keyOf(e, i)
    out[`experience:${k}:role`] = e.role || ''
    out[`experience:${k}:description`] = e.description || ''
  })
  return out
}

export function labelFor(target, data = {}) {
  if (target === 'title') return 'Headline'
  if (target === 'bio') return 'About me'
  if (target === 'skills') return 'Skills'
  const [kind, key, field] = target.split(':')
  const list = kind === 'project' ? data.projects || [] : data.experience || []
  const idx = list.findIndex((x, i) => keyOf(x, i) === key)
  const item = list[idx]
  const fieldName = { name: 'name', description: 'description', tech: 'tech stack', role: 'role' }[field] || field
  if (kind === 'project') return `Project “${item?.name || idx + 1}” — ${fieldName}`
  return `Experience “${item?.role || item?.company || idx + 1}” — ${fieldName}`
}

export function buildFixPrompt(data, review, design) {
  const fields = editableFields(data)
  const issues = [
    ...(review?.weaknesses || []).map((w) => `- Weakness: ${w}`),
    ...(review?.suggestions || []).map((s) => `- Suggestion (${s.priority || 'medium'}): ${s.title}${s.why ? ` — ${s.why}` : ''}${s.after ? ` (example: ${s.after})` : ''}`),
    ...(review?.lineEdits || []).map((e) => `- Sentence edit (${e.principle || 'clarity'}): "${e.quote}" -> "${e.rewrite}"`),
  ].join('\n')

  return `You are improving a developer's EXISTING portfolio after a review. Edit only the fields below.

CURRENT FIELDS (JSON, key -> current value):
${JSON.stringify(fields, null, 1).slice(0, 16000)}

OTHER CONTEXT (read-only): name: ${data.name || ''}; specialty: ${data.specialty || ''}; level: ${data.level || ''}; location: ${data.location || ''}.

WHAT THE REVIEW FOUND:
${issues || '- (no specific issues listed — tighten wording and make projects show problem, stack and outcome)'}

Rules:
- Propose at most 8 changes, highest impact first. When a sentence edit above matches text in a field, use it in that field. Change a field only when it clearly improves it.
- Use ONLY facts already present in the fields above. Never invent employers, numbers, metrics, users, awards or technologies.
  If a fix needs a fact you do not have (e.g. a metric), do NOT write one — put it in "tips" for the person instead.
- Write in the same language as the current text. Keep the person's voice; plain, specific, no buzzwords.
- "skills" and "...:tech" are arrays of short strings: you may remove duplicates, fix capitalisation, reorder by relevance,
  or add a technology that is already named elsewhere in the fields. Nothing else.
- Use the exact keys from CURRENT FIELDS as "target". Do not invent keys.

${design ? designBrief(design, review) : ''}
Return JSON:
{ "changes": [ { "target": "bio", "after": "…", "why": "one short sentence" } ],
  "design": { "layout": { "id": "…", "why": "…" } or null, "palette": { "id": "…", "why": "…" } or null },
  "tips": [ "up to 4 short things only the person can add, e.g. a live demo link for project X" ] }`
}

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** Keeps the AI's changes that point at real fields and really change something. */
export function normalizeChanges(json, data) {
  const fields = editableFields(data)
  const out = []
  const seen = new Set()
  for (const c of Array.isArray(json?.changes) ? json.changes : []) {
    const target = String(c?.target || '')
    if (!(target in fields) || seen.has(target)) continue
    const before = fields[target]
    let after = c.after
    if (Array.isArray(before)) {
      if (!Array.isArray(after)) after = String(after || '').split(',')
      after = [...new Set(after.map((x) => String(x).trim()).filter(Boolean))].slice(0, 40)
      if (!after.length) continue
    } else {
      after = String(after ?? '').trim()
      if (!after) continue
    }
    if (same(before, after)) continue
    seen.add(target)
    out.push({ id: target, target, label: labelFor(target, data), before, after, why: String(c.why || '').trim() })
  }
  return {
    changes: out.slice(0, 8),
    tips: (Array.isArray(json?.tips) ? json.tips : []).map((t) => String(t).trim()).filter(Boolean).slice(0, 4),
  }
}

/** Writes the chosen changes into a copy of the portfolio content. */
export function applyChanges(data, changes) {
  const next = structuredClone(data || {})
  for (const c of changes || []) {
    if (c.target === 'title' || c.target === 'bio' || c.target === 'skills') {
      next[c.target] = c.after
      continue
    }
    const [kind, key, field] = String(c.target).split(':')
    const listName = kind === 'project' ? 'projects' : kind === 'experience' ? 'experience' : null
    if (!listName || !Array.isArray(next[listName])) continue
    const idx = next[listName].findIndex((x, i) => keyOf(x, i) === key)
    if (idx === -1) continue
    next[listName][idx] = { ...next[listName][idx], [field]: c.after }
  }
  return next
}

export const PENDING_FIX_KEY = 'pg:fix-existing'


function designBrief(d, review) {
  const notes = (review?.scores || [])
    .filter((x) => ['design', 'accessibility', 'responsiveness', 'readability'].includes(x.key) && x.note)
    .map((x) => `- ${x.key}${x.analyzed ? ` (${x.score}/100)` : ''}: ${x.note}`)
    .join('\n')
  return `
DESIGN — you may also suggest a better look, chosen ONLY from the options below (never invent ids):
Current layout: ${d.layout}. Current colours: text ${d.colors.primary}, accent ${d.colors.accent}, background ${d.colors.bg}; text contrast ${d.textContrast ?? '?'}:1 (WCAG AA needs 4.5:1).
Review notes on the look:
${notes || '- none'}
Layouts that fit this portfolio:
${d.layouts.map((l) => `- ${l.id}: ${l.blurb}`).join('\n')}
Palettes (text contrast / accent contrast on the background):
${d.palettes.map((p) => `- ${p.id} "${p.name}": text ${p.text}:1, accent ${p.accentContrast}:1, ${isDark(p.bg) ? 'dark' : 'light'}`).join('\n')}
Design rules:
- Suggest a layout only if it clearly suits the content better (e.g. many projects -> a grid; long writing -> a calm, typography-first layout) or fixes something the review found. Otherwise null.
- Suggest a palette only if the current one is hard to read (contrast under 4.5:1), clashes with the person's field, or the review criticised the colours. It must have text contrast of at least 4.5:1. Keep a dark site dark and a light site light unless contrast forces it. Otherwise null.
- "why" names the reason and the principle (e.g. "WCAG 1.4.3 contrast", "visual hierarchy", "scannability").
`
}

/** Checks the AI's design picks against the real options and WCAG contrast. */
export function normalizeDesign(json, row = {}) {
  const d = designOptions(row)
  const out = []
  const lay = json?.design?.layout
  if (lay && lay.id && lay.id !== d.layout && d.layouts.some((l) => l.id === lay.id)) {
    out.push({
      id: 'design:layout',
      kind: 'layout',
      label: `Layout — ${LAYOUTS.find((l) => l.id === d.layout)?.name || d.layout} → ${LAYOUTS.find((l) => l.id === lay.id).name}`,
      before: d.layout,
      after: lay.id,
      why: String(lay.why || '').trim(),
    })
  }
  const pal = json?.design?.palette
  let pick = pal && pal.id ? d.palettes.find((p) => p.id === pal.id) : null
  let why = pal ? String(pal.why || '').trim() : ''
  if (pick && (pick.text < 4.5 || (pick.primary === d.colors.primary && pick.bg === d.colors.bg && pick.accent === d.colors.accent))) pick = null
  // The current colours fail WCAG contrast and the AI offered nothing usable: pick the
  // readable palette that keeps the site light or dark.
  if (!pick && d.textContrast !== null && d.textContrast < 4.5) {
    const sameMood = d.palettes.filter((p) => p.text >= 4.5 && isDark(p.bg) === isDark(d.colors.bg))
    pick = sameMood.sort((a, b) => b.text - a.text)[0] || null
    why = `Your text contrast is ${d.textContrast}:1 — below the 4.5:1 WCAG 2.2 AA minimum (1.4.3). This palette reads at ${pick?.text}:1.`
  }
  if (pick) {
    out.push({
      id: 'design:palette',
      kind: 'palette',
      label: `Colours — ${pick.name}`,
      before: { primary: d.colors.primary, accent: d.colors.accent, bg: d.colors.bg },
      after: { id: pick.id, name: pick.name, primary: pick.primary, accent: pick.accent, bg: pick.bg },
      contrastBefore: d.textContrast,
      contrastAfter: pick.text,
      why,
    })
  }
  return out
}
