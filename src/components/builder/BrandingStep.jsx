import { useRef, useState } from 'react'
import { Check, Image as ImageIcon, Sparkles, Trash2, Upload, Wand2 } from 'lucide-react'
import { Button, Spinner, useToast } from '../ui'
import { ai } from '../../lib/ai'
import { storage } from '../../lib/storage'

const STYLES = [
  { id: 'monogram', label: 'Monogram', hint: 'Your initials in a bold mark' },
  { id: 'geometric', label: 'Geometric', hint: 'Clean abstract shapes' },
  { id: 'gradient', label: 'Gradient orb', hint: 'Soft colour gradient' },
  { id: 'line', label: 'Line icon', hint: 'Minimal single-weight glyph' },
]

export default function BrandingStep({ draft, update }) {
  const [uploading, setUploading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [style, setStyle] = useState('monogram')
  const [options, setOptions] = useState([])
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const toast = useToast()

  async function onUpload(file) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const { url } = await storage.upload(file, file.name)
      update((d) => { d.logo = url; return d })
      toast('Logo uploaded', 'success')
    } catch {
      setError('That file could not be uploaded. Try a PNG or SVG under 25MB.')
    } finally {
      setUploading(false)
    }
  }

  async function generate() {
    setGenerating(true)
    setError('')
    const initials = (draft.data.name || 'You')
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase()
    const accent = draft.colors?.accent || '#C6F04E'
    const primary = draft.colors?.primary || '#12121A'
    const brief = {
      monogram: `a bold monogram logo made of the letters "${initials}", heavy geometric letterforms`,
      geometric: 'an abstract geometric logo mark built from simple overlapping shapes',
      gradient: 'a soft gradient orb logo mark, smooth colour transition',
      line: 'a minimal single-line-weight abstract logo glyph',
    }[style]
    const prompt = `Flat vector logo mark: ${brief}. Colours: ${primary} and ${accent}, on a plain white background. Centered, generous padding, no text other than the letters, no mockup, no shadow, no gradient mesh artefacts. Professional logo design for a ${draft.data.specialty || 'software'} developer's personal portfolio.`
    try {
      const res = await ai.run(prompt, { image: true })
      const url = res.images?.[0]
      if (!url) throw new Error('empty')
      setOptions((prev) => [url, ...prev].slice(0, 4))
    } catch (e) {
      setError(
        e?.code === 'IMAGE_MODEL_UNAVAILABLE'
          ? 'AI logo design is not switched on for this site yet. Upload your own logo, or keep your initial in your colours.'
          : e?.code === 'QUOTA_EXCEEDED'
          ? 'The AI usage limit was reached for now. Wait a minute, or upload your own logo.'
          : 'The logo did not come back. Try again, or upload your own file.',
      )
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="space-y-4">
      <section className="card p-4 md:p-5">
        <div className="flex items-start gap-2.5 mb-4">
          <span className="w-8 h-8 rounded-lg grid place-items-center shrink-0" style={{ background: 'var(--surface-2)' }}>
            <ImageIcon size={15} />
          </span>
          <div>
            <h3 className="font-semibold text-[15px] leading-tight">Your logo</h3>
            <p className="text-[12px] muted mt-0.5">Entirely optional — without one, your initial is used in your own colours.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div
            className="w-24 h-24 rounded-2xl grid place-items-center shrink-0 overflow-hidden"
            style={{
              border: '1px dashed var(--line-strong)',
              background:
                'repeating-conic-gradient(var(--surface-2) 0% 25%, var(--surface) 0% 50%) 50% / 16px 16px',
            }}
          >
            {draft.logo ? (
              <img src={draft.logo} alt="Your logo" className="w-full h-full object-contain p-2" />
            ) : (
              <span className="text-2xl font-bold display" style={{ color: 'var(--muted)' }}>
                {(draft.data.name || 'You').trim().charAt(0).toUpperCase()}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              className="hidden"
              onChange={(e) => onUpload(e.target.files?.[0])}
            />
            <Button variant="soft" onClick={() => fileRef.current?.click()} loading={uploading}>
              <Upload size={15} /> Upload file
            </Button>
            {draft.logo && (
              <Button variant="ghost" onClick={() => update((d) => { d.logo = ''; return d })}>
                <Trash2 size={15} /> Remove
              </Button>
            )}
          </div>
        </div>
        {error && <p className="text-[12px] mt-3 leading-relaxed" style={{ color: '#b45309' }}>{error}</p>}
      </section>

      <section className="card p-4 md:p-5">
        <div className="flex items-start gap-2.5 mb-4">
          <span className="w-8 h-8 rounded-lg grid place-items-center shrink-0" style={{ background: 'rgb(var(--color-primary) / 0.12)', color: 'rgb(var(--color-primary))' }}>
            <Wand2 size={15} />
          </span>
          <div>
            <h3 className="font-semibold text-[15px] leading-tight">Or have the genie design one</h3>
            <p className="text-[12px] muted mt-0.5">Generated in your palette.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
          {STYLES.map((s) => {
            const active = style === s.id
            return (
              <button
                key={s.id}
                onClick={() => setStyle(s.id)}
                className="rounded-xl p-2.5 text-left transition"
                style={{
                  background: active ? 'rgb(var(--color-primary) / 0.08)' : 'var(--surface-2)',
                  border: `1px solid ${active ? 'rgb(var(--color-primary))' : 'var(--line)'}`,
                }}
              >
                <div className="text-[12px] font-semibold">{s.label}</div>
                <div className="text-[10.5px] muted leading-tight mt-0.5">{s.hint}</div>
              </button>
            )
          })}
        </div>

        <Button onClick={generate} loading={generating} variant="accent">
          <Sparkles size={15} /> {generating ? 'Designing' : options.length ? 'Generate another' : 'Generate a logo'}
        </Button>

        {generating && (
          <div className="mt-4 flex items-center gap-2.5 text-[12.5px] muted">
            <Spinner /> Sketching options in {draft.colors?.accent || 'your accent'}…
          </div>
        )}

        {!!options.length && (
          <div className="mt-4">
            <div className="text-[11px] font-bold uppercase tracking-wider muted mb-2">Pick one</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {options.map((url) => {
                const selected = draft.logo === url
                return (
                  <button
                    key={url}
                    onClick={() => update((d) => { d.logo = selected ? '' : url; return d })}
                    className="relative rounded-xl overflow-hidden aspect-square transition"
                    style={{ border: `2px solid ${selected ? 'rgb(var(--color-primary))' : 'var(--line)'}`, background: '#fff' }}
                  >
                    <img src={url} alt="Logo option" className="w-full h-full object-contain p-2" />
                    {selected && (
                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full grid place-items-center" style={{ background: 'rgb(var(--color-primary))', color: 'var(--on-primary)' }}>
                        <Check size={12} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
