import { useState } from 'react'
import {
  BookOpen, Briefcase, Check, Github, GraduationCap, Lightbulb, Link2, Plus, Sparkles,
  Trash2, User, Wand2, X,
} from 'lucide-react'
import { Button, Field, useToast } from '../ui'
import { SPECIALTIES, LEVELS, SKILL_POOL } from '../../data/templates'
import {
  NOW_YEAR, YEAR_MAX_FUTURE, cleanSkills, fieldId, periodLabel, skillProblem, textProblem,
  trim, webUrlProblem, yearsDesc,
} from '../../data/validation'
import { http } from '../../lib/http'
import { ai } from '../../lib/ai'
import EnhanceDialog from './EnhanceDialog'

const START_YEARS = yearsDesc(YEAR_MAX_FUTURE)
const END_YEARS = yearsDesc(NOW_YEAR)
const EDU_END_YEARS = yearsDesc(YEAR_MAX_FUTURE)

function Section({ icon: Icon, title, hint, action, children }) {
  return (
    <section className="card p-4 md:p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg grid place-items-center shrink-0" style={{ background: 'var(--surface-2)' }}>
            <Icon size={15} />
          </span>
          <div className="min-w-0">
            <h3 className="font-semibold text-[15px] leading-tight">{title}</h3>
            {hint && <p className="text-[12px] muted mt-0.5 leading-relaxed">{hint}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Err({ msg }) {
  if (!msg) return null
  return <p className="text-[11.5px] mt-1.5 leading-relaxed" style={{ color: 'var(--bad-ink)' }} role="alert">{msg}</p>
}

export default function ContentStep({ draft, update, errors = {}, showErrors = false }) {
  const [enhance, setEnhance] = useState(null)
  const [skillInput, setSkillInput] = useState('')
  const [skillError, setSkillError] = useState('')
  const [questions, setQuestions] = useState(null)
  const [asking, setAsking] = useState(false)
  const [ghUser, setGhUser] = useState(draft.data.githubUser || '')
  const [ghLoading, setGhLoading] = useState(false)
  const [ghRepos, setGhRepos] = useState(null)
  const [ghSelected, setGhSelected] = useState([])
  const [ghError, setGhError] = useState('')
  const [review, setReview] = useState(null)
  const [importing, setImporting] = useState(false)
  const toast = useToast()

  const d = draft.data
  const links = d.links || {}
  const setData = (mut) => update((next) => { mut(next.data); return next })

  const err = (key) => (showErrors ? errors[key] : null)
  const inv = (key) => (err(key) ? { borderColor: 'var(--bad-ink)' } : undefined)

  const setField = (key, value) => setData((x) => { x[key] = value })
  const setTextField = (key, value) => setData((x) => { x[key] = value })
  const trimField = (key) => setData((x) => { x[key] = trim(x[key]) })

  function setLink(key, value) {
    setData((x) => { x.links = { ...x.links, [key]: value } })
  }

  /* ── skills ─────────────────────────────────────── */
  function addSkill(raw) {
    const problem = skillProblem(raw, d.skills || [])
    if (problem) {
      setSkillError(problem)
      return
    }
    setSkillError('')
    setData((x) => { x.skills = [...(x.skills || []), trim(raw)] })
    setSkillInput('')
  }
  function removeSkill(s) {
    setData((x) => { x.skills = (x.skills || []).filter((k) => k !== s) })
  }

  /* ── projects ───────────────────────────────────── */
  function addProject(p = {}) {
    setData((x) => {
      x.projects = [...(x.projects || []), {
        id: crypto.randomUUID(), name: '', description: '', tech: [], url: '', repo: '', ...p,
      }]
    })
  }
  function patchProject(id, patch) {
    setData((x) => { x.projects = x.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
  }
  function removeProject(id) {
    setData((x) => { x.projects = x.projects.filter((p) => p.id !== id) })
  }

  /* ── experience / education ─────────────────────── */
  function addExperience() {
    setData((x) => {
      x.experience = [...(x.experience || []), {
        id: crypto.randomUUID(), role: '', company: '', period: '', startYear: '', endYear: '', current: false, description: '',
      }]
    })
  }
  function patchExperience(id, patch) {
    setData((x) => {
      x.experience = (x.experience || []).map((e) => {
        if (e.id !== id) return e
        const next = { ...e, ...patch }
        if (next.current) next.endYear = ''
        next.period = periodLabel(next)
        return next
      })
    })
  }
  function removeExperience(id) {
    setData((x) => { x.experience = x.experience.filter((e) => e.id !== id) })
  }
  function addEducation() {
    setData((x) => {
      x.education = [...(x.education || []), {
        id: crypto.randomUUID(), school: '', degree: '', period: '', startYear: '', endYear: '',
      }]
    })
  }
  function patchEducation(id, patch) {
    setData((x) => {
      x.education = (x.education || []).map((e) => {
        if (e.id !== id) return e
        const next = { ...e, ...patch }
        next.period = periodLabel(next)
        return next
      })
    })
  }
  function removeEducation(id) {
    setData((x) => { x.education = x.education.filter((e) => e.id !== id) })
  }

  /* ── ask the genie what's missing ───────────────── */
  async function askWhatIsMissing() {
    setAsking(true)
    setQuestions(null)
    try {
      const { json, text } = await ai.run(
        `A developer is building a portfolio. Here is what they have:
${JSON.stringify({ name: d.name, title: d.title, specialty: d.specialty, level: d.level, bio: d.bio, skills: d.skills, projects: (d.projects || []).map((p) => ({ name: p.name, description: p.description })), experience: d.experience })}

Ask the 4 most useful questions that would let a writer make this portfolio stronger without inventing anything.
Return JSON: { "questions": ["...", "..."] } — short, specific, one line each.`,
        { json: true },
      )
      const qs = Array.isArray(json?.questions) ? json.questions : null
      setQuestions(qs?.length ? qs : [typeof text === 'string' ? text : 'Add at least one project with a concrete outcome.'])
    } catch {
      setQuestions(['The genie is unavailable right now — try again in a moment.'])
    } finally {
      setAsking(false)
    }
  }

  /* ── GitHub import ──────────────────────────────── */
  async function loadRepos() {
    const user = ghUser.trim().replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\/.*$/, '')
    if (!user) return
    setGhLoading(true)
    setGhError('')
    setGhRepos(null)
    setReview(null)
    setGhSelected([])
    try {
      const repos = await http.getJSON(
        `https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=updated`,
      )
      if (!Array.isArray(repos)) throw new Error('unexpected')
      const usable = repos
        .filter((r) => !r.fork && !r.archived)
        .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0) || new Date(b.pushed_at) - new Date(a.pushed_at))
      setGhRepos(usable)
      setData((x) => { x.githubUser = user })
      setLink('github', `https://github.com/${user}`)
      if (!usable.length) setGhError('No public, non-fork repositories found for that account.')
    } catch (e) {
      if (e?.code === 'HOST_NOT_APPROVED') {
        setGhError('GitHub is not connected yet — the app owner needs to approve api.github.com on the connection card in the chat.')
      } else if (e?.status === 404) {
        setGhError('No GitHub account with that username.')
      } else if (e?.status === 403 || e?.status === 429) {
        setGhError('GitHub’s public rate limit is used up for now. Try again in a little while, or add projects manually.')
      } else {
        setGhError('Could not reach GitHub. Check the username and try again.')
      }
    } finally {
      setGhLoading(false)
    }
  }

  function toggleRepo(fullName) {
    setGhSelected((prev) => (prev.includes(fullName) ? prev.filter((f) => f !== fullName) : [...prev, fullName]))
  }

  async function importSelected() {
    const picked = (ghRepos || []).filter((r) => ghSelected.includes(r.full_name)).slice(0, 8)
    if (!picked.length) return
    setImporting(true)
    setGhError('')
    try {
      const enriched = []
      for (const repo of picked) {
        let readme = ''
        try {
          const res = await http.fetch(`https://api.github.com/repos/${repo.full_name}/readme`)
          if (res.status === 200) {
            const parsed = JSON.parse(res.body)
            const bin = atob(String(parsed.content || '').replace(/\s/g, ''))
            const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
            readme = new TextDecoder().decode(bytes).slice(0, 1600)
          }
        } catch {
          /* a missing README is fine — the rest still describes the project */
        }
        enriched.push({
          repo: repo.full_name,
          githubDescription: repo.description || '',
          language: repo.language || '',
          topics: repo.topics || [],
          stars: repo.stargazers_count || 0,
          readme,
        })
      }

      const { json } = await ai.run(
        `You are a senior engineer writing portfolio entries for someone else's open-source projects.
For each project below, write an accurate 1–2 sentence portfolio description of what it does and why it is interesting, using ONLY the evidence given (GitHub description, topics, language, README excerpt). Name the concrete technology stack you can see. Never invent features, users, numbers or outcomes. If the evidence is thin, describe what the code evidently does in plainer terms.

PROJECTS:
${JSON.stringify(enriched)}

Return JSON: { "projects": [ { "repo": "owner/name", "description": "...", "tech": ["..."] } ] }`,
        { json: true },
      )
      const list = Array.isArray(json?.projects) ? json.projects : []
      if (!list.length) throw new Error('no result')
      setReview(
        enriched.map((e) => {
          const match = list.find((l) => l.repo?.toLowerCase() === e.repo.toLowerCase())
          const repo = picked.find((r) => r.full_name === e.repo)
          return {
            repo: e.repo,
            name: e.repo.split('/')[1],
            url: repo?.html_url || `https://github.com/${e.repo}`,
            original: e.githubDescription || '(no description on GitHub)',
            improved: match?.description || e.githubDescription || '',
            tech: (match?.tech?.length ? match.tech : [e.language, ...(e.topics || []).slice(0, 3)].filter(Boolean)),
            accepted: true,
          }
        }),
      )
    } catch (e) {
      if (e?.code === 'HOST_NOT_APPROVED') setGhError('GitHub is not connected yet — waiting for the app owner to approve it.')
      else setGhError('The genie could not summarise those repositories. Try fewer repos, or add them manually.')
    } finally {
      setImporting(false)
    }
  }

  function commitReview() {
    const accepted = (review || []).filter((r) => r.accepted && r.improved)
    if (!accepted.length) return toast('Pick at least one project', 'error')
    // Imported data is checked before it lands: a row that would fail its own
    // field rules is dropped rather than saved broken.
    const rows = accepted
      .map((r) => ({
        id: crypto.randomUUID(),
        name: r.name,
        description: r.improved,
        tech: cleanSkills(r.tech || []),
        url: '',
        repo: r.url,
        source: 'github',
      }))
      .filter((r) => !textProblem(r.name, { label: 'Project name', required: true })
        && trim(r.description).length >= 20
        && !webUrlProblem(r.repo, { label: 'Repository link' }))
    const skipped = accepted.length - rows.length
    if (!rows.length) return toast('Those repositories have no usable name, description or link — add the project by hand.', 'error')
    setData((x) => { x.projects = [...(x.projects || []), ...rows] })
    toast(`Added ${rows.length} project${rows.length > 1 ? 's' : ''}${skipped ? ` · ${skipped} skipped` : ''}`, skipped ? 'error' : 'success')
    setReview(null)
    setGhRepos(null)
    setGhSelected([])
  }

  const suggestions = SKILL_POOL.filter(
    (s) => !(d.skills || []).includes(s) && (!skillInput || s.toLowerCase().includes(skillInput.toLowerCase())),
  ).slice(0, 10)

  return (
    <div className="space-y-4">
      <Section icon={User} title="Who you are" hint="This is the first paragraph a recruiter reads.">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Full name" required error={err('name')} id={fieldId('name')}>
            <input
              className="input"
              style={inv('name')}
              value={d.name}
              onChange={(e) => setTextField('name', e.target.value)}
              onBlur={() => trimField('name')}
              placeholder="Ada Lovelace"
              autoComplete="name"
            />
          </Field>
          <Field label="Professional title" required error={err('title')} id={fieldId('title')}>
            <div className="flex gap-2">
              <input
                className="input"
                style={inv('title')}
                value={d.title}
                onChange={(e) => setTextField('title', e.target.value)}
                onBlur={() => trimField('title')}
                placeholder="Full-Stack Engineer"
              />
              <button
                onClick={() => setEnhance({ kind: 'title', original: d.title, onAccept: (t) => setField('title', t) })}
                title="Improve with AI"
                aria-label="Improve the title with AI"
                className="shrink-0 w-11 grid place-items-center rounded-xl"
                style={{ background: 'rgb(var(--color-primary) / 0.1)', color: 'rgb(var(--color-primary))' }}
              >
                <Sparkles size={16} />
              </button>
            </div>
          </Field>
          <Field label="Specialty" required error={err('specialty')} id={fieldId('specialty')}>
            <select
              className="input"
              style={inv('specialty')}
              value={d.specialty}
              onChange={(e) => setField('specialty', e.target.value)}
            >
              {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Experience level" required error={err('level')} id={fieldId('level')}>
            <select className="input" value={d.level} onChange={(e) => setField('level', e.target.value)}>
              {LEVELS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Location" optional error={err('location')} id={fieldId('location')} className="sm:col-span-2">
            <input
              className="input"
              style={inv('location')}
              value={d.location}
              onChange={(e) => setTextField('location', e.target.value)}
              onBlur={() => trimField('location')}
              placeholder="Lisbon, Portugal · remote"
            />
          </Field>
        </div>
      </Section>

      <Section icon={Link2} title="Contact links" hint="Shown on the portfolio and used by the QR share card.">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Email" required error={err('email')} id={fieldId('email')}>
            <input
              className="input"
              style={inv('email')}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={links.email}
              onChange={(e) => setLink('email', e.target.value)}
              onBlur={() => setLink('email', trim(links.email))}
              placeholder="you@example.com"
            />
          </Field>
          <Field label="Phone" optional error={err('phone')} id={fieldId('phone')}>
            <input
              className="input"
              style={inv('phone')}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={d.phone || ''}
              onChange={(e) => setTextField('phone', e.target.value)}
              onBlur={() => trimField('phone')}
              placeholder="+971 50 123 4567"
            />
          </Field>
          <Field label="GitHub" optional error={err('github')} id={fieldId('github')}>
            <input
              className="input"
              style={inv('github')}
              value={links.github}
              onChange={(e) => setLink('github', e.target.value)}
              onBlur={() => setLink('github', trim(links.github))}
              placeholder="https://github.com/you"
            />
          </Field>
          <Field label="LinkedIn" optional error={err('linkedin')} id={fieldId('linkedin')}>
            <input
              className="input"
              style={inv('linkedin')}
              value={links.linkedin}
              onChange={(e) => setLink('linkedin', e.target.value)}
              onBlur={() => setLink('linkedin', trim(links.linkedin))}
              placeholder="https://linkedin.com/in/you"
            />
          </Field>
          <Field label="Website" optional error={err('website')} id={fieldId('website')} className="sm:col-span-2">
            <input
              className="input"
              style={inv('website')}
              value={links.website}
              onChange={(e) => setLink('website', e.target.value)}
              onBlur={() => setLink('website', trim(links.website))}
              placeholder="https://you.dev"
            />
          </Field>

          <div className="sm:col-span-2 space-y-2 pt-1">
            <label className="flex items-start gap-2.5 text-[12.5px] cursor-pointer">
              <input
                type="checkbox"
                checked={!!d.showEmail}
                onChange={(e) => setField('showEmail', e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[rgb(var(--color-primary))]"
              />
              <span>
                Show my email on the public portfolio
                <br />
                <span className="muted">Off by default. Visitors can still reach you through the Contact button.</span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-[12.5px] cursor-pointer">
              <input
                type="checkbox"
                checked={!!d.showPhone}
                onChange={(e) => setField('showPhone', e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[rgb(var(--color-primary))]"
              />
              <span>
                Show my phone number on the public portfolio
                <br />
                <span className="muted">Off by default. Nothing is published unless you tick this.</span>
              </span>
            </label>
          </div>
        </div>
      </Section>

      <Section
        icon={BookOpen}
        title="About me"
        hint="Two or three sentences. The genie will rewrite it — you approve the result."
        action={
          <Button variant="soft" className="!min-h-[38px] !py-1.5 !px-3 text-xs" onClick={() => setEnhance({ kind: 'bio', original: d.bio, onAccept: (t) => setField('bio', t) })}>
            <Sparkles size={13} /> Improve
          </Button>
        }
      >
        <div id={fieldId('bio')}>
          <textarea
            className="input min-h-[130px] leading-relaxed"
            style={inv('bio')}
            value={d.bio}
            onChange={(e) => setTextField('bio', e.target.value)}
            placeholder="What you build, who you build it for, and the one thing you are unusually good at."
          />
          <div className="flex items-center justify-between gap-2 mt-1.5">
            <Err msg={err('bio')} />
            <span className="text-[11px] muted ml-auto shrink-0">{trim(d.bio).length} characters</span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="ghost" className="!min-h-[36px] !py-1 text-xs" onClick={askWhatIsMissing} loading={asking}>
            <Lightbulb size={13} /> What am I missing?
          </Button>
        </div>
        {!!questions && (
          <div className="mt-3 rounded-2xl p-3.5 text-[12.5px] leading-relaxed" style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-semibold">Answer these and try again</span>
              <button onClick={() => setQuestions(null)} className="muted" aria-label="Close"><X size={13} /></button>
            </div>
            <ul className="list-disc pl-4 space-y-1 muted">
              {questions.map((q, i) => <li key={i}>{q}</li>)}
            </ul>
          </div>
        )}
      </Section>

      <Section icon={Wand2} title="Skills" hint="Only list what you would defend in an interview.">
        <div id={fieldId('skills')}>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {(d.skills || []).map((s) => (
              <span key={s} className="chip !pr-1.5">
                {s}
                <button onClick={() => removeSkill(s)} className="rounded-full p-0.5 hover:bg-black/10" aria-label={`Remove ${s}`}>
                  <X size={11} />
                </button>
              </span>
            ))}
            {(d.skills || []).length === 0 && <span className="text-[12.5px] muted">No skills added yet.</span>}
          </div>
          <div className="flex gap-2">
            <input
              className="input"
              style={inv('skills')}
              value={skillInput}
              onChange={(e) => { setSkillInput(e.target.value); setSkillError('') }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(skillInput) } }}
              placeholder="Type a skill and press Enter"
            />
            <Button variant="soft" onClick={() => addSkill(skillInput)} className="shrink-0 !px-3" aria-label="Add skill">
              <Plus size={15} />
            </Button>
          </div>
          <Err msg={skillError || err('skills')} />
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button key={s} onClick={() => addSkill(s)} className="chip hover:opacity-70 transition">+ {s}</button>
            ))}
          </div>
        </div>
      </Section>

      <Section
        icon={Github}
        title="Projects"
        hint="Import from GitHub or add your own. Descriptions get rewritten from the real README — never invented."
        action={
          <Button variant="soft" className="!min-h-[38px] !py-1.5 !px-3 text-xs" onClick={() => addProject()}>
            <Plus size={13} /> Manual
          </Button>
        }
      >
        {/* GitHub importer */}
        <div className="rounded-2xl p-3.5 mb-4" style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
          <div className="flex items-center gap-2 mb-2">
            <Github size={14} />
            <span className="text-[12.5px] font-semibold">Import public repositories</span>
          </div>
          <div className="flex gap-2">
            <input
              className="input !bg-[var(--surface)]"
              value={ghUser}
              onChange={(e) => setGhUser(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadRepos()}
              placeholder="GitHub username"
            />
            <Button onClick={loadRepos} loading={ghLoading} className="shrink-0 !px-3.5">
              {ghLoading ? 'Loading' : 'Find'}
            </Button>
          </div>

          {ghError && <p className="text-[12px] mt-2 leading-relaxed" style={{ color: 'var(--warn-ink)' }}>{ghError}</p>}

          {!!ghRepos && !review && (
            <div className="mt-3">
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {ghRepos.map((r) => {
                  const on = ghSelected.includes(r.full_name)
                  return (
                    <button
                      key={r.full_name}
                      onClick={() => toggleRepo(r.full_name)}
                      className="w-full text-left rounded-xl px-2.5 py-2 flex items-start gap-2.5 transition"
                      style={{ background: 'var(--surface)', border: `1px solid ${on ? 'rgb(var(--color-primary))' : 'var(--line)'}` }}
                    >
                      <span
                        className="mt-0.5 w-4 h-4 rounded grid place-items-center shrink-0"
                        style={{ background: on ? 'rgb(var(--color-primary))' : 'transparent', border: `1.5px solid ${on ? 'rgb(var(--color-primary))' : 'var(--line-strong)'}`, color: 'var(--on-primary)' }}
                      >
                        {on && <Check size={11} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12.5px] font-semibold truncate">{r.name}</span>
                        <span className="block text-[11.5px] muted truncate">{r.description || 'No description'}</span>
                      </span>
                      <span className="text-[10.5px] muted shrink-0 flex items-center gap-1">
                        {r.language && <span>{r.language}</span>}
                        {!!r.stargazers_count && <span>★{r.stargazers_count}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center justify-between mt-2.5">
                <span className="text-[11.5px] muted">{ghSelected.length} selected</span>
                <Button className="!min-h-[36px] !py-1.5 text-xs" onClick={importSelected} loading={importing} disabled={!ghSelected.length}>
                  {importing ? 'Reading READMEs' : 'Write descriptions'}
                </Button>
              </div>
            </div>
          )}

          {!!review && (
            <div className="mt-3 space-y-2">
              <p className="text-[11.5px] muted">Check each rewrite, then add them. Original = what GitHub says.</p>
              {review.map((r, i) => (
                <div key={r.repo} className="rounded-xl p-3" style={{ background: 'var(--surface)', border: `1px solid ${r.accepted ? 'rgb(var(--color-primary) / 0.5)' : 'var(--line)'}` }}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[12.5px] font-semibold truncate">{r.name}</span>
                    <button
                      onClick={() => setReview((prev) => prev.map((x, xi) => (xi === i ? { ...x, accepted: !x.accepted } : x)))}
                      className="text-[11px] font-semibold px-2 py-1 rounded-full shrink-0"
                      style={{ background: 'var(--surface-2)' }}
                    >
                      {r.accepted ? 'Included' : 'Skipped'}
                    </button>
                  </div>
                  <p className="text-[11.5px] muted leading-relaxed mb-1.5"><span className="font-semibold">GitHub:</span> {r.original}</p>
                  <p className="text-[12.5px] leading-relaxed">{r.improved}</p>
                  {!!r.tech.length && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {r.tech.map((t) => <span key={t} className="chip !text-[10.5px] !py-0.5">{t}</span>)}
                    </div>
                  )}
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" className="!min-h-[36px] text-xs" onClick={() => setReview(null)}>Cancel</Button>
                <Button className="!min-h-[36px] text-xs" onClick={commitReview}>Add projects</Button>
              </div>
            </div>
          )}
        </div>

        {/* project list */}
        <div className="space-y-2.5" id={fieldId('projects')}>
          {(d.projects || []).map((p, idx) => {
            const k = `project.${p.id}`
            return (
              <div key={p.id} className="rounded-2xl p-3.5" style={{ border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[11px] font-bold muted">#{idx + 1}</span>
                  <input
                    className="input !bg-[var(--surface)] !py-1.5 !text-[13px] font-semibold"
                    style={inv(`${k}.name`)}
                    value={p.name}
                    onChange={(e) => patchProject(p.id, { name: e.target.value })}
                    onBlur={() => patchProject(p.id, { name: trim(p.name) })}
                    placeholder="Project name"
                  />
                  <button onClick={() => removeProject(p.id)} className="shrink-0 w-8 h-8 grid place-items-center rounded-lg muted hover:bg-black/5" aria-label="Remove project">
                    <Trash2 size={14} />
                  </button>
                </div>
                <Err msg={err(`${k}.name`)} />
                <textarea
                  className="input !bg-[var(--surface)] !text-[12.5px] min-h-[72px] leading-relaxed"
                  style={inv(`${k}.description`)}
                  value={p.description}
                  onChange={(e) => patchProject(p.id, { description: e.target.value })}
                  placeholder="What it does, who it is for, and the interesting technical part."
                />
                <Err msg={err(`${k}.description`)} />
                <div className="grid sm:grid-cols-2 gap-2 mt-2">
                  <div>
                    <input
                      className="input !bg-[var(--surface)] !py-1.5 !text-[12px]"
                      style={inv(`${k}.tech`)}
                      value={(p.tech || []).join(', ')}
                      onChange={(e) => patchProject(p.id, { tech: e.target.value.split(',').map((t) => t.trim()) })}
                      onBlur={(e) => patchProject(p.id, { tech: cleanSkills(e.target.value.split(',')) })}
                      placeholder="Tech, comma separated"
                    />
                    <Err msg={err(`${k}.tech`)} />
                  </div>
                  <div>
                    <input
                      className="input !bg-[var(--surface)] !py-1.5 !text-[12px]"
                      style={inv(`${k}.url`)}
                      value={p.url || ''}
                      onChange={(e) => patchProject(p.id, { url: e.target.value })}
                      onBlur={() => patchProject(p.id, { url: trim(p.url) })}
                      placeholder="Live link (optional)"
                    />
                    <Err msg={err(`${k}.url`)} />
                  </div>
                </div>
                <div className="mt-2">
                  <input
                    className="input !bg-[var(--surface)] !py-1.5 !text-[12px]"
                    style={inv(`${k}.repo`)}
                    value={p.repo || ''}
                    onChange={(e) => patchProject(p.id, { repo: e.target.value })}
                    onBlur={() => patchProject(p.id, { repo: trim(p.repo) })}
                    placeholder="Repository link (optional) — github.com/you/project"
                  />
                  <Err msg={err(`${k}.repo`)} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    className="!min-h-[32px] !py-1 !px-2 text-[11.5px]"
                    onClick={() => setEnhance({ kind: 'project', original: p.description, onAccept: (t) => patchProject(p.id, { description: t }) })}
                  >
                    <Sparkles size={12} /> Improve description
                  </Button>
                  {p.repo && <a href={p.repo} target="_blank" rel="noreferrer" className="text-[11px] muted underline truncate max-w-[12rem]">{p.repo.replace('https://github.com/', '')}</a>}
                  {p.source === 'github' && <span className="chip !text-[10px] !py-0.5">from GitHub</span>}
                </div>
              </div>
            )
          })}
          {(d.projects || []).length === 0 && (
            <p className="text-[12.5px] muted py-2">No projects yet — import from GitHub or add one manually.</p>
          )}
          <Err msg={err('projects')} />
        </div>
      </Section>

      <Section icon={Briefcase} title="Experience" hint="Optional, but it answers the seniority question fast."
               action={<Button variant="ghost" className="!min-h-[34px] !py-1 !px-2 text-xs" onClick={addExperience}><Plus size={13} /> Add</Button>}>
        <div className="space-y-2.5">
          {(d.experience || []).map((e) => {
            const k = `exp.${e.id}`
            return (
              <div key={e.id} className="rounded-2xl p-3.5" style={{ border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
                <div className="grid sm:grid-cols-2 gap-2">
                  <div id={fieldId(`${k}.role`)}>
                    <input
                      className="input !bg-[var(--surface)] !py-1.5 !text-[12.5px]"
                      style={inv(`${k}.role`)}
                      value={e.role}
                      onChange={(ev) => patchExperience(e.id, { role: ev.target.value })}
                      onBlur={() => patchExperience(e.id, { role: trim(e.role) })}
                      placeholder="Role"
                    />
                    <Err msg={err(`${k}.role`)} />
                  </div>
                  <div id={fieldId(`${k}.company`)}>
                    <input
                      className="input !bg-[var(--surface)] !py-1.5 !text-[12.5px]"
                      style={inv(`${k}.company`)}
                      value={e.company}
                      onChange={(ev) => patchExperience(e.id, { company: ev.target.value })}
                      onBlur={() => patchExperience(e.id, { company: trim(e.company) })}
                      placeholder="Company"
                    />
                    <Err msg={err(`${k}.company`)} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-2" id={fieldId(`${k}.dates`)}>
                  <select
                    className="input !bg-[var(--surface)] !py-1.5 !text-[12.5px]"
                    style={inv(`${k}.dates`)}
                    value={e.startYear || ''}
                    onChange={(ev) => patchExperience(e.id, { startYear: ev.target.value })}
                    aria-label="Start year"
                  >
                    <option value="">Start year</option>
                    {START_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <select
                    className="input !bg-[var(--surface)] !py-1.5 !text-[12.5px] disabled:opacity-50"
                    style={inv(`${k}.dates`)}
                    value={e.endYear || ''}
                    onChange={(ev) => patchExperience(e.id, { endYear: ev.target.value })}
                    disabled={!!e.current}
                    aria-label="End year"
                  >
                    <option value="">End year</option>
                    {END_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                <label className="flex items-center gap-2 mt-2 text-[12px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!e.current}
                    onChange={(ev) => patchExperience(e.id, { current: ev.target.checked })}
                    className="w-4 h-4 accent-[rgb(var(--color-primary))]"
                  />
                  <span>I still work here (Present)</span>
                </label>
                <Err msg={err(`${k}.dates`)} />

                <textarea
                  className="input !bg-[var(--surface)] !text-[12px] mt-2 min-h-[56px]"
                  style={inv(`${k}.description`)}
                  value={e.description}
                  onChange={(ev) => patchExperience(e.id, { description: ev.target.value })}
                  placeholder="One line on what you owned."
                />
                <Err msg={err(`${k}.description`)} />
                <div className="flex items-center gap-2 mt-1.5">
                  <button
                    onClick={() => setEnhance({ kind: 'experience', original: e.description, onAccept: (t) => patchExperience(e.id, { description: t }) })}
                    className="text-[11.5px] font-semibold inline-flex items-center gap-1"
                    style={{ color: 'rgb(var(--color-primary))' }}
                  >
                    <Sparkles size={11} /> Improve
                  </button>
                  <button onClick={() => removeExperience(e.id)} className="ml-auto muted" aria-label="Remove experience"><Trash2 size={13} /></button>
                </div>
              </div>
            )
          })}
          {(d.experience || []).length === 0 && <p className="text-[12.5px] muted">Nothing added.</p>}
        </div>
      </Section>

      <Section icon={GraduationCap} title="Education" hint="Optional. Expected graduation dates are fine."
               action={<Button variant="ghost" className="!min-h-[34px] !py-1 !px-2 text-xs" onClick={addEducation}><Plus size={13} /> Add</Button>}>
        <div className="space-y-2.5">
          {(d.education || []).map((e) => {
            const k = `edu.${e.id}`
            return (
              <div key={e.id} className="rounded-2xl p-3.5" style={{ border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
                <div className="grid sm:grid-cols-2 gap-2">
                  <div id={fieldId(`${k}.school`)}>
                    <input
                      className="input !bg-[var(--surface)] !py-1.5 !text-[12.5px]"
                      style={inv(`${k}.school`)}
                      value={e.school}
                      onChange={(ev) => patchEducation(e.id, { school: ev.target.value })}
                      onBlur={() => patchEducation(e.id, { school: trim(e.school) })}
                      placeholder="School"
                    />
                    <Err msg={err(`${k}.school`)} />
                  </div>
                  <div id={fieldId(`${k}.degree`)}>
                    <input
                      className="input !bg-[var(--surface)] !py-1.5 !text-[12.5px]"
                      style={inv(`${k}.degree`)}
                      value={e.degree}
                      onChange={(ev) => patchEducation(e.id, { degree: ev.target.value })}
                      onBlur={() => patchEducation(e.id, { degree: trim(e.degree) })}
                      placeholder="Degree (optional)"
                    />
                    <Err msg={err(`${k}.degree`)} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2" id={fieldId(`${k}.dates`)}>
                  <select
                    className="input !bg-[var(--surface)] !py-1.5 !text-[12.5px]"
                    style={inv(`${k}.dates`)}
                    value={e.startYear || ''}
                    onChange={(ev) => patchEducation(e.id, { startYear: ev.target.value })}
                    aria-label="Start year"
                  >
                    <option value="">Start year</option>
                    {START_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <select
                    className="input !bg-[var(--surface)] !py-1.5 !text-[12.5px]"
                    style={inv(`${k}.dates`)}
                    value={e.endYear || ''}
                    onChange={(ev) => patchEducation(e.id, { endYear: ev.target.value })}
                    aria-label="End year"
                  >
                    <option value="">End year</option>
                    {EDU_END_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                <Err msg={err(`${k}.dates`)} />
                <div className="flex justify-end mt-1">
                  <button onClick={() => removeEducation(e.id)} className="muted" aria-label="Remove education"><Trash2 size={13} /></button>
                </div>
              </div>
            )
          })}
          {(d.education || []).length === 0 && <p className="text-[12.5px] muted">Nothing added.</p>}
        </div>
      </Section>

      <EnhanceDialog
        open={!!enhance}
        onClose={() => setEnhance(null)}
        original={enhance?.original || ''}
        kind={enhance?.kind || 'bio'}
        context={d}
        onAccept={(t) => enhance?.onAccept?.(t)}
      />
    </div>
  )
}

