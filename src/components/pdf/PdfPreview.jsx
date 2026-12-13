import React, { useEffect, useRef, useState } from 'react'
import { Check, FileText, Maximize2, Presentation } from 'lucide-react'
import { Modal, Button } from '../ui'
import { pdfTemplate, sheetSpec } from '../../data/pdfTemplates'
import { PdfSheets, pagesOf } from './sheets'

/* ────────────────────────────────────────────────────────────
   The PDF template card and its preview, shared verbatim by the
   Templates page and by the builder. One implementation, so a
   template's name, thumbnail, page count and full preview can
   never differ between the two places.
   ──────────────────────────────────────────────────────────── */

function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const update = () => setWidth(el.clientWidth)
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

/** The first page scaled to fit a fixed box — always the whole page, never cropped. */
export function SheetThumb({ templateId, data, colors, logo, qr, height }) {
  const spec = sheetSpec(templateId)
  const [ref, width] = useWidth()
  const pageH = spec.px * (spec.h / spec.w)
  const scale = width ? Math.min(width / spec.px, height / pageH) : 0
  return (
    <div ref={ref} className="w-full overflow-hidden flex items-start justify-center" style={{ height }}>
      {scale > 0 && (
        <div
          style={{
            width: spec.px * scale,
            height: pageH * scale,
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.14)',
          }}
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: spec.px }}>
            <PdfSheets templateId={templateId} data={data} colors={colors} logo={logo} qr={qr} limit={1} />
          </div>
        </div>
      )}
    </div>
  )
}

/** Every page at readable width, stacked in order. */
export function SheetStack({ templateId, data, colors, logo, qr }) {
  const spec = sheetSpec(templateId)
  const [ref, width] = useWidth()
  const scale = width ? width / spec.px : 0
  return (
    <div ref={ref} className="w-full">
      {scale > 0 && (
        <div style={{ width: spec.px * scale }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: spec.px }}>
            <PdfSheets templateId={templateId} data={data} colors={colors} logo={logo} qr={qr} />
          </div>
        </div>
      )}
    </div>
  )
}

/** The full deck, page by page — exactly what the download will contain. */
export function PdfPreviewModal({ open, templateId, data, colors, logo, qr, onClose, onUse, using, useLabel }) {
  if (!open) return null
  const tpl = pdfTemplate(templateId)
  const count = pagesOf(tpl.id, data).length
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${tpl.name} preview`}
      subtitle={`${tpl.kind === 'slide' ? 'Landscape slides' : 'Portrait pages'} · ${count} page${count === 1 ? '' : 's'} · exactly what the PDF will contain`}
      wide
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11.5px] muted">Pages are shown in order, as they will download.</span>
          {onUse && (
            <Button onClick={() => onUse(tpl.id)}>
              {using ? <><Check size={15} /> Selected</> : (useLabel || 'Use this PDF template')}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-3">
        <SheetStack templateId={tpl.id} data={data} colors={colors} logo={logo} qr={qr} />
        <p className="text-[11.5px] muted leading-relaxed">
          Static by design — nothing here moves. Links print as text rather than as clickable buttons.
        </p>
      </div>
    </Modal>
  )
}

/**
 * One PDF template in a grid.
 * `onSelect` applies the design; `onPreview` opens the full deck.
 * `showStyle` adds the design-character chip, used on the browse page.
 */
export function PdfTemplateCard({ tpl, active, onSelect, onPreview, data, colors, logo, qr, ctaLabel, showStyle, styleLabel }) {
  const KindIcon = tpl.kind === 'slide' ? Presentation : FileText
  const count = pagesOf(tpl.id, data).length
  return (
    <div
      className="card overflow-hidden flex flex-col"
      style={{ borderColor: active ? 'rgb(var(--color-primary))' : 'var(--line)', borderWidth: active ? 2 : 1 }}
    >
      <button onClick={() => onPreview(tpl.id)} className="block w-full text-left" aria-label={`Preview ${tpl.name}`}>
        <div style={{ background: 'var(--surface-2)' }} className="p-2.5">
          <SheetThumb templateId={tpl.id} data={data} colors={colors} logo={logo} qr={qr} height={168} />
        </div>
      </button>
      <div className="p-3 flex-1 flex flex-col gap-2">
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold flex items-center gap-1.5">
            {tpl.name}
            {active && <Check size={14} style={{ color: 'rgb(var(--color-primary))' }} />}
          </div>
          <div className="text-[11.5px] muted leading-snug mt-0.5">{tpl.blurb}</div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="chip text-[10.5px]">
            <KindIcon size={11} /> {tpl.kind === 'slide' ? 'Slides' : 'Document'}
          </span>
          <span className="chip text-[10.5px]">{count} page{count === 1 ? '' : 's'}</span>
          <span className="chip text-[10.5px]">Static</span>
          {showStyle && tpl.style && (
            <span className="chip text-[10.5px] capitalize">{styleLabel || tpl.style}</span>
          )}
        </div>
        {tpl.bestFor ? <div className="text-[11px] muted leading-snug">Best for: {tpl.bestFor}</div> : null}
        <div className="flex gap-2 mt-auto pt-1">
          <Button variant={active ? 'soft' : 'primary'} className="flex-1" onClick={() => onSelect(tpl.id)}>
            {active ? <><Check size={14} /> Selected</> : (ctaLabel || 'Use this')}
          </Button>
          <Button variant="ghost" onClick={() => onPreview(tpl.id)} aria-label={`Preview ${tpl.name}`}>
            <Maximize2 size={15} />
          </Button>
        </div>
      </div>
    </div>
  )
}
