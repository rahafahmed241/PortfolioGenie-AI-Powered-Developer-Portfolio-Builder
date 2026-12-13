// Field-level validation for the portfolio builder.
// Every rule returns null when the value is acceptable, or a short sentence
// that the builder shows under the field. Nothing here mutates data.

import { SPECIALTIES, LEVELS } from './templates'

export const NOW_YEAR = new Date().getFullYear()
export const YEAR_MIN = 1950
export const YEAR_MAX_FUTURE = NOW_YEAR + 6

export const trim = (v) => (typeof v === 'string' ? v.trim() : '')

/** Stable DOM id for a field, shared by the builder (scroll-to) and the form. */
export const fieldId = (key) => `fld-${String(key).replace(/[^a-zA-Z0-9_-]/g, '-')}`

export function yearsDesc(max, min = YEAR_MIN) {
  const out = []
  for (let y = max; y >= min; y--) out.push(String(y))
  return out
}

/* ── primitives ───────────────────────────────────── */

const HAS_LETTER = /\p{L}/u
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/
const EMAILISH = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i
const URLISH = /:\/\/|^www\.|linkedin\.com|github\.com|gitlab\.com|bitbucket\.org/i

/** A string that is really a pasted link or email address, not a name. */
export function looksLikeLink(s) {
  return EMAILISH.test(s) || URLISH.test(s)
}

/**
 * Free text that must read like a human name / title / company / place.
 * Letters in any script are accepted; digits are fine inside a real value.
 */
export function textProblem(raw, opts = {}) {
  const { label = 'This field', required = false, min = 2, max = 120 } = opts
  const v = trim(raw)
  if (!v) return required ? `${label} is required.` : null
  if (v.length < min) return `${label} looks too short.`
  if (v.length > max) return `${label} is too long — keep it under ${max} characters.`
  if (!HAS_LETTER.test(v)) return `${label} needs letters — numbers or symbols alone are not enough.`
  if (looksLikeLink(v)) return `${label} should be plain text, not a link or email address.`
  return null
}

export function emailProblem(raw, { required = false } = {}) {
  const v = trim(raw)
  if (!v) return required ? 'Email is required.' : null
  if (/\s/.test(v)) return 'An email address cannot contain spaces.'
  if (v.length > 254) return 'That email address is too long.'
  if (!EMAIL_RE.test(v)) return 'Enter a valid email address, like you@example.com.'
  if (/\.\./.test(v)) return 'Enter a valid email address, like you@example.com.'
  return null
}

export function phoneProblem(raw, { required = false } = {}) {
  const v = trim(raw)
  if (!v) return required ? 'Phone number is required.' : null
  if (!/^\+?[\d()\s.-]+$/.test(v)) {
    return 'Use digits only, with an optional leading + and spaces or dashes.'
  }
  const digits = v.replace(/\D/g, '')
  if (digits.length < 7) return 'That phone number looks too short — include the full number.'
  if (digits.length > 15) return 'That phone number looks too long — at most 15 digits.'
  if (v.startsWith('+') && digits.length < 8) return 'Add the country code after the +, e.g. +971 50 123 4567.'
  if (/^(\d)\1+$/.test(digits)) return 'That does not look like a real phone number.'
  return null
}

/* ── links ────────────────────────────────────────── */

export function normalizeUrl(raw) {
  const v = trim(raw)
  if (!v) return ''
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return v
  return `https://${v}`
}

export function parseUrl(raw) {
  const v = normalizeUrl(raw)
  if (!v) return null
  try {
    const u = new URL(v)
    if (!u.hostname) return null
    return u
  } catch {
    return null
  }
}

export function webUrlProblem(raw, { label = 'This link', required = false } = {}) {
  const v = trim(raw)
  if (!v) return required ? `${label} is required.` : null
  if (/\s/.test(v)) return 'A link cannot contain spaces.'
  const u = parseUrl(v)
  if (!u) return 'Enter a full web address, like https://example.com.'
  if (!/^https?:$/.test(u.protocol)) return 'Only http:// and https:// links are supported.'
  const host = u.hostname.toLowerCase()
  if (!host.includes('.')) return 'That address is missing a domain, like example.com.'
  if (!/^[a-z0-9.-]+$/.test(host)) return 'That web address has characters a domain cannot contain.'
  const tld = host.split('.').pop()
  if (!/^[a-z]{2,}$/.test(tld) && !/^xn--[a-z0-9-]+$/.test(tld)) {
    return 'That address is missing a real domain ending, like .com, .dev or .io.'
  }
  if (u.username || u.password) return 'Remove the username and password from the address.'
  return null
}

const GH_USER_RE = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i

export function normalizeGithub(raw) {
  const v = trim(raw)
  if (!v) return ''
  if (!/[/.]/.test(v)) return `https://github.com/${v}`
  const u = parseUrl(v)
  if (!u) return v
  const parts = u.pathname.split('/').filter(Boolean)
  return parts[0] ? `https://github.com/${parts[0]}` : v
}

export function githubProfileProblem(raw, { required = false } = {}) {
  const v = trim(raw)
  if (!v) return required ? 'GitHub is required.' : null
  if (!/[/.]/.test(v)) {
    return GH_USER_RE.test(v) ? null : 'That GitHub username looks wrong.'
  }
  const u = parseUrl(v)
  if (!u) return 'Enter a GitHub link like https://github.com/yourname, or just your username.'
  if (!/^https?:$/.test(u.protocol)) return 'Only http:// and https:// links are supported.'
  const host = u.hostname.toLowerCase().replace(/^www\./, '')
  if (host !== 'github.com') return 'That is not a GitHub link — it must be github.com/yourname.'
  const parts = u.pathname.split('/').filter(Boolean)
  if (!parts.length) return 'Add your username: github.com/yourname.'
  if (parts.length > 1) return 'Use your profile link (github.com/yourname), not a repository — repositories belong in the project fields.'
  if (!GH_USER_RE.test(parts[0])) return 'That GitHub username looks wrong.'
  return null
}

export function normalizeLinkedIn(raw) {
  const v = trim(raw)
  if (!v) return ''
  const u = parseUrl(v)
  if (!u) return v
  const parts = u.pathname.split('/').filter(Boolean)
  const at = parts.indexOf('in')
  return at >= 0 && parts[at + 1] ? `https://www.linkedin.com/in/${parts[at + 1]}` : v
}

export function linkedinProblem(raw, { required = false } = {}) {
  const v = trim(raw)
  if (!v) return required ? 'LinkedIn is required.' : null
  const u = parseUrl(v)
  if (!u) return 'Enter your LinkedIn profile link, like https://linkedin.com/in/yourname.'
  if (!/^https?:$/.test(u.protocol)) return 'Only http:// and https:// links are supported.'
  const host = u.hostname.toLowerCase().replace(/^www\./, '')
  if (host !== 'linkedin.com' && !host.endsWith('.linkedin.com')) {
    return 'That is not a LinkedIn link — it must be linkedin.com/in/yourname.'
  }
  const parts = u.pathname.split('/').filter(Boolean)
  if (parts[0] !== 'in' || !parts[1]) {
    return 'Use your profile link, in the form linkedin.com/in/yourname.'
  }
  if (!/^[\p{L}\d\-_%]+$/u.test(parts[1])) return 'That LinkedIn profile name looks wrong.'
  return null
}

const CODE_HOSTS = ['github.com', 'gitlab.com', 'bitbucket.org', 'codeberg.org', 'sourceforge.net', 'gitea.com']

/** A repository page belongs in the repository field — on a code host, with a project path. */
export function repoUrlProblem(raw, { required = false } = {}) {
  const base = webUrlProblem(raw, { label: 'Repository link', required })
  if (base) return base
  const u = parseUrl(raw)
  if (!u) return null
  const host = u.hostname.toLowerCase().replace(/^www\./, '')
  if (!CODE_HOSTS.includes(host)) {
    return 'Use the repository page on GitHub, GitLab, Bitbucket or Codeberg — a website belongs in the live link.'
  }
  const parts = u.pathname.split('/').filter(Boolean)
  if (parts.length < 2) {
    return 'That is an account, not a repository — use the project page, like github.com/you/project.'
  }
  return null
}

/* ── skills ───────────────────────────────────────── */

export function skillProblem(raw, existing = []) {
  const v = trim(raw)
  if (!v) return 'Type a skill first.'
  if (v.length > 40) return 'Keep a skill under 40 characters.'
  if (!HAS_LETTER.test(v)) return 'A skill needs letters, not only numbers or symbols.'
  if (looksLikeLink(v) || /^https?:/i.test(v)) return 'Skills are names, not links or email addresses.'
  if (existing.some((s) => trim(s).toLowerCase() === v.toLowerCase())) return 'That skill is already on the list.'
  return null
}

export function cleanSkills(list = []) {
  const seen = new Set()
  const out = []
  for (const raw of list) {
    const v = trim(raw)
    if (!v) continue
    const k = v.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(v)
  }
  return out
}

/* ── dates ────────────────────────────────────────── */

export function periodLabel(entry) {
  const start = Number(entry?.startYear) || 0
  const end = Number(entry?.endYear) || 0
  if (!start) return trim(entry?.period || '')
  if (entry?.current) return `${start} — Present`
  return end ? `${start} — ${end}` : String(start)
}

export function dateProblem(entry, kind = 'experience') {
  const start = Number(entry?.startYear) || 0
  const end = Number(entry?.endYear) || 0
  // Legacy free-text period from an older draft: accept it while it names a year,
  // so nothing already written is blocked from publishing.
  if (!start && trim(entry?.period)) {
    return /(19|20)\d{2}/.test(entry.period) ? null : 'Pick the years for this entry.'
  }
  if (!start) return kind === 'education' ? null : 'Pick a start year.'
  if (start < YEAR_MIN || start > YEAR_MAX_FUTURE) return `Pick a start year between ${YEAR_MIN} and ${YEAR_MAX_FUTURE}.`
  if (kind === 'experience' && start > NOW_YEAR) return 'A job cannot start in the future.'
  if (entry?.current) {
    if (end) return 'Choose Present or an end year — not both.'
    return null
  }
  if (!end) return kind === 'education' ? null : 'Pick an end year, or tick Present if this is your current role.'
  if (end < start) return 'The end year cannot be before the start year.'
  if (kind === 'education') {
    if (end > YEAR_MAX_FUTURE) return 'That graduation year is too far in the future.'
  } else if (end > NOW_YEAR) {
    return 'A past role cannot end in the future — tick Present if you still work there.'
  }
  return null
}

/** Fills startYear/endYear/current from an older free-text period, when it parses. */
export function normalizeDates(data) {
  const fix = (entry, kind) => {
    if (!entry || entry.startYear) return entry
    const text = trim(entry.period)
    if (!text) return entry
    const years = text.match(/(19|20)\d{2}/g) || []
    if (!years.length) return entry
    const isPresent = /present|now|current|today/i.test(text)
    if (!isPresent && years.length < 2) return entry
    const startYear = years[0]
    const endYear = isPresent ? '' : years[years.length - 1]
    if (Number(endYear) && Number(endYear) < Number(startYear)) return entry
    const next = { ...entry, startYear, endYear, current: isPresent && kind === 'experience' }
    next.period = periodLabel(next)
    return next
  }
  return {
    ...data,
    experience: (data?.experience || []).map((e) => fix(e, 'experience')),
    education: (data?.education || []).map((e) => fix(e, 'education')),
  }
}

/* ── the whole content step ───────────────────────── */

/**
 * Validates every content field. Returns
 *   { errors: {key: message}, list: [key...], first, ok, checks }
 * Keys are field ids (see fieldId) so the builder can scroll to them.
 */
export function validateContent(data) {
  const d = data || {}
  const links = d.links || {}
  const errors = {}
  const list = []
  const put = (key, message) => {
    if (!message || errors[key]) return
    errors[key] = message
    list.push(key)
  }

  put('name', textProblem(d.name, { label: 'Full name', required: true, max: 80 }))
  put('title', textProblem(d.title, { label: 'Professional title', required: true, max: 90 }))
  put('specialty', SPECIALTIES.includes(d.specialty) ? null : 'Choose a specialty.')
  put('level', LEVELS.includes(d.level) ? null : 'Choose your experience level.')
  put('location', textProblem(d.location, { label: 'Location', min: 2, max: 80 }))

  put('email', emailProblem(links.email, { required: true }))
  put('phone', phoneProblem(d.phone))
  put('linkedin', linkedinProblem(links.linkedin))
  put('github', githubProfileProblem(links.github))
  put('website', webUrlProblem(links.website, { label: 'Website' }))
  put('githubUser', d.githubUser ? githubProfileProblem(d.githubUser) : null)

  const bio = trim(d.bio)
  if (!bio) put('bio', 'About me is required — write a few sentences, or use Improve and approve the result.')
  else if (bio.length < 60) put('bio', `A little more detail — at least 60 characters (${bio.length} so far).`)
  else if (bio.length > 1400) put('bio', 'Keep About me under 1400 characters.')
  else if (looksLikeLink(bio) && bio.length < 90) put('bio', 'That looks like a pasted link rather than a description of you.')

  const skills = cleanSkills(d.skills || [])
  if (skills.length < 3) {
    put('skills', `Add at least 3 skills — ${skills.length ? `${skills.length} so far` : 'none yet'}.`)
  }
  for (const s of skills) {
    const p = skillProblem(s, [])
    if (p) { put('skills', p); break }
  }

  const projects = d.projects || []
  const namedProjects = projects.filter((p) => trim(p.name))
  if (!namedProjects.length) {
    put('projects', 'Add at least one project with a title and a description.')
  }
  for (const p of projects) {
    const k = `project.${p.id}`
    put(`${k}.name`, textProblem(p.name, { label: 'Project name', required: true, min: 2, max: 80 }))
    const desc = trim(p.description)
    if (!desc) put(`${k}.description`, 'A project needs a description of what it does.')
    else if (desc.length < 20) put(`${k}.description`, 'A sentence or two, please — at least 20 characters.')
    else if (desc.length > 700) put(`${k}.description`, 'Keep the description under 700 characters.')
    put(`${k}.url`, webUrlProblem(p.url, { label: 'Live link' }))
    put(`${k}.repo`, repoUrlProblem(p.repo))
    const tech = (p.tech || []).map(trim).filter(Boolean)
    if (tech.some((t) => looksLikeLink(t) || /^https?:/i.test(t))) {
      put(`${k}.tech`, 'List technologies by name — links belong in the live link or repository field.')
    } else if (tech.length !== cleanSkills(tech).length) {
      put(`${k}.tech`, 'That stack list has a duplicate.')
    }
  }

  for (const e of d.experience || []) {
    const k = `exp.${e.id}`
    put(`${k}.role`, textProblem(e.role, { label: 'Role', required: true, min: 2, max: 90 }))
    put(`${k}.company`, textProblem(e.company, { label: 'Company', required: true, min: 1, max: 90 }))
    put(`${k}.dates`, dateProblem(e, 'experience'))
    const desc = trim(e.description)
    if (desc.length > 600) put(`${k}.description`, 'Keep this line under 600 characters.')
  }

  for (const e of d.education || []) {
    const k = `edu.${e.id}`
    put(`${k}.school`, textProblem(e.school, { label: 'School', required: true, min: 2, max: 90 }))
    put(`${k}.degree`, textProblem(e.degree, { label: 'Degree', min: 2, max: 90 }))
    put(`${k}.dates`, dateProblem(e, 'education'))
  }

  const checks = [
    { ok: !errors.name, label: 'Your name' },
    { ok: !errors.title, label: 'A professional title' },
    { ok: !errors.specialty && !errors.level, label: 'Specialty and experience level' },
    { ok: !errors.email, label: 'A valid email address' },
    { ok: !errors.bio, label: 'An About me of at least a couple of sentences' },
    { ok: !errors.skills, label: 'At least 3 skills' },
    { ok: !errors.projects, label: 'At least 1 project with a title and description' },
    { ok: list.length === 0, label: 'Every field you filled in is valid' },
  ]

  return { errors, list, first: list[0] || null, ok: list.length === 0, checks }
}

export function validateColors(colors) {
  const keys = ['primary', 'accent', 'bg']
  for (const k of keys) {
    const v = trim(colors?.[k])
    if (!/^#[0-9a-f]{6}$/i.test(v)) return 'Pick a colour or paste a 6-digit hex value like #12121A.'
  }
  return null
}
