import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight, BadgeCheck, Bot, FileDown, Github, Palette, PenLine, QrCode, ScanSearch, Sparkles, Wand2,
} from 'lucide-react'
import PortfolioPreview, { PreviewFrame } from '../components/PortfolioPreview'
import { Button } from '../components/ui'
import { TEMPLATES } from '../data/templates'
import { useRequireAuth } from '../hooks/useRequireAuth'

const featureDraft = {
  data: TEMPLATES[0].data,
  layout: 'spotlight',
  colors: { primary: '#12121A', accent: '#C6F04E', bg: '#FAF9F4' },
}

const STEPS = [
  { icon: Palette, title: 'Pick a look', body: 'Five layouts, ten palettes, or your own colours — previewed live as you choose.' },
  { icon: PenLine, title: 'Bring your content', body: 'Import public GitHub repos or type it in. We never invent a skill or a number.' },
  { icon: Wand2, title: 'Let the genie rewrite', body: 'Every bio and project description rewritten to sound like you, side by side with the original.' },
  { icon: QrCode, title: 'Publish + share', body: 'A permanent page, a PDF, and a QR code you can print on anything.' },
]

const VALUE = [
  { icon: Bot, title: 'AI assistant on every screen', body: '“Make the header darker.” “Add a testimonials section.” It edits the draft and you can undo instantly.' },
  { icon: Github, title: 'GitHub import', body: 'Pulls your public repositories and READMEs, then writes real descriptions of what each one does.' },
  { icon: ScanSearch, title: 'Portfolio review', body: 'Score an existing site or PDF out of 100, with only what can actually be checked marked as analysed.' },
  { icon: FileDown, title: 'Website, PDF, or both', body: 'One draft, two outputs. The PDF keeps your colours and carries your QR code if you want it.' },
]

export default function Home() {
  const navigate = useNavigate()
  const requireAuth = useRequireAuth()
  // The hero card keeps its tilt until it is tapped, toggling it straight on a
  // touch screen the way hover does with a mouse. Hover behaviour is unchanged.
  const [tilted, setTilted] = useState(true)
  const lastPointer = useRef('')

  function start() {
    // Building needs an account, so signed-out visitors meet the account screen
    // first — with the builder remembered as the destination. Browsing the home
    // page stays public.
    if (requireAuth('/build')) navigate('/build')
  }

  return (
    <div className="animate-fade">
      {/* ── Hero ─────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b hairline">
        <div className="absolute inset-0 grid-bg opacity-70 pointer-events-none" />
        <div
          className="absolute -top-40 -right-32 w-[34rem] h-[34rem] rounded-full blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgb(var(--color-primary) / 0.22), transparent 70%)' }}
        />
        <div className="relative max-w-6xl mx-auto w-full px-4 md:px-8 pt-5 pb-9 sm:pt-10 md:py-20 grid lg:grid-cols-[1.05fr_0.95fr] gap-5 md:gap-10 lg:gap-14 items-center">
          <div className="animate-rise min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1.5 mb-3.5 md:mb-6 text-[11px] md:text-[11.5px] font-semibold max-w-full"
                 style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
              <span className="rounded-full px-2 py-0.5" style={{ background: 'rgb(var(--color-secondary))', color: '#12121a' }}>NEW</span>
              <span className="muted">AI rewriting + portfolio scoring</span>
            </div>
            <h1 className="text-[1.6rem] min-[360px]:text-[1.75rem] leading-[1.05] sm:text-[2.6rem] md:text-6xl font-bold tracking-[-0.03em]">
              Your work deserves
              <br />
              <span className="relative inline-block">
                <span className="relative z-10">a better portfolio.</span>
                <span
                  className="absolute left-0 right-0 bottom-1.5 h-3 -z-0 rounded"
                  style={{ background: 'rgb(var(--color-secondary))', opacity: 0.55 }}
                />
              </span>
            </h1>
            <p className="mt-2.5 md:mt-5 text-[13px] sm:text-[15.5px] leading-relaxed muted max-w-lg">
              PortfolioGenie interviews you, imports your GitHub, and writes the copy — then ships a website,
              a PDF, and a QR code. No blank page, no filler sentences.
            </p>
            <div className="mt-4 md:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 md:gap-3">
              <Button onClick={start} className="!px-5 md:!px-6 !py-2.5 md:!py-3 !text-[13.5px] sm:!text-[0.9rem]">
                Start Building Your Portfolio <ArrowRight size={17} />
              </Button>
              <Button variant="soft" onClick={() => navigate('/templates')} className="!py-2.5 md:!py-3 !text-[13.5px] sm:!text-[0.9rem]">
                Browse templates
              </Button>
            </div>
            <div className="mt-3.5 md:mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 md:gap-x-5 md:gap-y-2 text-[11px] md:text-[12px] muted">
              <span className="inline-flex items-center gap-1.5"><BadgeCheck size={14} /> Free account · about a minute</span>
              <span className="inline-flex items-center gap-1.5"><Sparkles size={14} /> Auto-saved as you go</span>
              <span className="inline-flex items-center gap-1.5"><QrCode size={14} /> Permanent share link</span>
            </div>
          </div>

          <div className="relative animate-rise mt-1 md:mt-0 min-w-0" style={{ animationDelay: '120ms' }}>
            <div
              className={`rounded-[26px] p-2 md:p-2.5 select-none transition-transform duration-500 hover:rotate-0 min-w-0 ${tilted ? 'rotate-[-1.6deg]' : 'rotate-0'}`}
              style={{ background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: '0 40px 80px -40px rgba(0,0,0,.55)' }}
              onTouchStart={() => { lastPointer.current = 'touch' }}
              onPointerDown={(e) => { lastPointer.current = e.pointerType || lastPointer.current }}
              onClick={() => { if (lastPointer.current === 'touch') setTilted((v) => !v) }}
            >
              <PreviewFrame className="rounded-[18px] hero-frame">
                <PortfolioPreview data={featureDraft.data} layout="spotlight" colors={featureDraft.colors} />
              </PreviewFrame>
            </div>
            <div
              className="absolute -bottom-4 left-0 md:-bottom-5 md:-left-6 floaty rounded-2xl px-3 py-2.5 md:px-4 md:py-3 flex items-center gap-2.5 md:gap-3 max-w-[calc(100%-1rem)]"
              style={{ background: 'var(--surface)', border: '1px solid var(--line)', boxShadow: 'var(--shadow)' }}
            >
              <span className="w-8 h-8 md:w-9 md:h-9 rounded-xl grid place-items-center shrink-0" style={{ background: 'rgb(var(--color-secondary))', color: '#12121a' }}>
                <Wand2 size={16} />
              </span>
              <div className="min-w-0">
                <div className="text-[10.5px] md:text-[11px] muted leading-none mb-1">Bio rewritten</div>
                <div className="text-[12px] md:text-[12.5px] font-semibold leading-none">+38% clearer</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────── */}
      <section className="max-w-6xl mx-auto w-full px-4 md:px-8 py-14 md:py-20">
        <div className="max-w-2xl mb-10">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] mb-2.5" style={{ color: 'rgb(var(--color-primary))' }}>
            Four steps
          </div>
          <h2 className="text-3xl md:text-4xl font-semibold leading-tight">From a blank page to a published portfolio.</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <div key={title} className="card p-5 animate-rise" style={{ animationDelay: `${i * 70}ms` }}>
              <div className="flex items-center justify-between mb-4">
                <span className="w-10 h-10 rounded-xl grid place-items-center" style={{ background: 'var(--surface-2)' }}>
                  <Icon size={19} />
                </span>
                <span className="display text-2xl font-bold opacity-15">0{i + 1}</span>
              </div>
              <h3 className="font-semibold text-[15px] mb-1.5">{title}</h3>
              <p className="text-[13px] muted leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Value ────────────────────────────────────── */}
      <section className="border-y hairline" style={{ background: 'var(--surface)' }}>
        <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-14 md:py-20 grid md:grid-cols-2 gap-x-12 gap-y-8">
          {VALUE.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex gap-4">
              <span className="w-11 h-11 shrink-0 rounded-2xl grid place-items-center"
                    style={{ background: 'rgb(var(--color-primary) / 0.1)', color: 'rgb(var(--color-primary))' }}>
                <Icon size={19} />
              </span>
              <div>
                <h3 className="font-semibold mb-1.5">{title}</h3>
                <p className="text-[13.5px] muted leading-relaxed max-w-md">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Closing CTA ──────────────────────────────── */}
      <section className="max-w-6xl mx-auto w-full px-4 md:px-8 py-14 md:py-20">
        <div
          className="relative overflow-hidden rounded-[28px] p-6 sm:p-8 md:p-12 text-center"
          style={{ background: 'var(--cta-bg)', color: 'var(--cta-text)', border: '1px solid var(--cta-line)' }}
        >
          <div className="absolute inset-0 opacity-[0.07] grid-bg" />
          <div className="relative">
            <h2 className="text-3xl md:text-4xl font-semibold mb-3" style={{ color: '#fff' }}>
              Ten minutes. One honest draft.
            </h2>
            <p className="max-w-md mx-auto text-sm leading-relaxed mb-7" style={{ color: 'var(--cta-muted)' }}>
              The wizard walks you through it, the AI handles the words, and you approve every line before anything goes live.
            </p>
            {/* max-w-full lets the label wrap on a narrow phone instead of being
                clipped by the panel's rounded corners. */}
            <Button variant="accent" onClick={start} className="!px-5 sm:!px-6 !py-3 max-w-full">
              Start Building Your Portfolio <ArrowRight size={17} />
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
