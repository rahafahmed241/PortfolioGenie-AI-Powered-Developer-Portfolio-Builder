import React, { useRef, useState } from 'react'
import { FileText, Presentation, Image as ImageIcon, Upload, Trash2 } from 'lucide-react'
import { Button, useToast } from '../ui'
import { storage } from '../../lib/storage'
import { PDF_KINDS, PDF_SAMPLE, pdfTemplate, pdfTemplatesOfKind } from '../../data/pdfTemplates'
import { PdfTemplateCard } from './PdfPreview'

/* The card, the thumbnail and the full-page preview live in PdfPreview.jsx, so
   the Templates page and this builder step render the identical thing. */

export function PdfTemplateGallery({ value, onChange, onPreview, data, colors, logo, qr }) {
  const [kind, setKind] = useState(() => pdfTemplate(value).kind)
  const shown = pdfTemplatesOfKind(kind)
  const groupNote = PDF_KINDS.find((k) => k.id === kind)?.note || ''

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {PDF_KINDS.map((k) => {
          const active = kind === k.id
          const Icon = k.id === 'slide' ? Presentation : FileText
          return (
            <button
              key={k.id}
              onClick={() => setKind(k.id)}
              className="chip"
              style={{
                background: active ? 'rgb(var(--color-primary))' : 'var(--surface-2)',
                color: active ? 'rgb(var(--color-bg))' : 'var(--muted)',
                borderColor: active ? 'rgb(var(--color-primary))' : 'var(--line)',
              }}
            >
              <Icon size={12} /> {k.label} ({pdfTemplatesOfKind(k.id).length})
            </button>
          )
        })}
      </div>
      <p className="text-[11.5px] muted leading-relaxed">
        {groupNote} Your PDF is built from this layout and downloads exactly as previewed.
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        {shown.map((tpl) => (
          <PdfTemplateCard
            key={tpl.id}
            tpl={tpl}
            active={value === tpl.id}
            onSelect={onChange}
            onPreview={onPreview}
            data={data}
            colors={colors}
            logo={logo}
            qr={qr}
            ctaLabel="Use this"
          />
        ))}
      </div>
    </div>
  )
}

/* ── images ─────────────────────────────────────── */

function UploadButton({ label, onFile, busy }) {
  const ref = useRef(null)
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onFile(file)
        }}
      />
      <Button variant="ghost" onClick={() => ref.current?.click()} loading={busy}>
        <Upload size={14} /> {label}
      </Button>
    </>
  )
}

export function PdfImagesCard({ draft, update }) {
  const toast = useToast()
  const [busy, setBusy] = useState('')
  const photo = draft.data?.photo || ''
  const allProjects = draft.data?.projects || []
  const projects = allProjects.filter((p) => p.name || p.description)

  async function upload(key, file) {
    if (!file.type.startsWith('image/')) {
      toast('That file is not an image. Use a JPG or PNG.', 'error')
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      toast('That image is over 25MB. Use a smaller file.', 'error')
      return
    }
    setBusy(key)
    try {
      const { url } = await storage.upload(file, file.name)
      if (key === 'photo') {
        update((d) => {
          d.data.photo = url
          return d
        })
      } else {
        const index = Number(key.split(':')[1])
        update((d) => {
          const target = (d.data.projects || [])[index]
          if (target) target.image = url
          return d
        })
      }
      toast('Image added', 'success')
    } catch {
      toast('That image could not be uploaded. Try a JPG or PNG under 25MB.', 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="card p-4 md:p-5 space-y-4">
      <div>
        <h3 className="font-semibold text-[15px] flex items-center gap-2">
          <ImageIcon size={16} style={{ color: 'rgb(var(--color-primary))' }} /> Photos
        </h3>
        <p className="text-[12px] muted leading-relaxed mt-1">
          Optional. A photo appears on the cover or title slide; project images fill the project cards. Without them the
          layout falls back to your initials and a labelled empty frame — nothing breaks.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div
          className="w-16 h-16 rounded-xl overflow-hidden flex items-center justify-center shrink-0"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}
        >
          {photo ? (
            <img src={photo} alt="Your photo" className="w-full h-full object-cover" />
          ) : (
            <ImageIcon size={18} className="muted" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-semibold">Your photo</div>
          <div className="text-[11.5px] muted">Used in the PDF only.</div>
        </div>
        <div className="flex items-center gap-1">
          <UploadButton label={photo ? 'Replace' : 'Upload'} busy={busy === 'photo'} onFile={(f) => upload('photo', f)} />
          {photo && (
            <button
              onClick={() => update((d) => { d.data.photo = ''; return d })}
              className="p-2 rounded-lg muted hover:opacity-70"
              aria-label="Remove photo"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {projects.length > 0 && (
        <div className="space-y-2">
          <div className="text-[12.5px] font-semibold">Project images</div>
          {projects.map((pr, i) => {
            const index = allProjects.indexOf(pr)
            return (
              <div key={`${pr.name || 'project'}-${index}`} className="flex items-center gap-2.5">
                <div
                  className="w-11 h-11 rounded-lg overflow-hidden flex items-center justify-center shrink-0"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}
                >
                  {pr.image ? (
                    <img src={pr.image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon size={14} className="muted" />
                  )}
                </div>
                <div className="min-w-0 flex-1 text-[12px] truncate">{pr.name || 'Untitled project'}</div>
                <UploadButton
                  label={pr.image ? 'Replace' : 'Add'}
                  busy={busy === `project:${index}`}
                  onFile={(f) => upload(`project:${index}`, f)}
                />
                {pr.image && (
                  <button
                    onClick={() =>
                      update((d) => {
                        const target = (d.data.projects || [])[index]
                        if (target) target.image = ''
                        return d
                      })
                    }
                    className="p-2 rounded-lg muted hover:opacity-70"
                    aria-label="Remove image"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

export { PDF_SAMPLE }
