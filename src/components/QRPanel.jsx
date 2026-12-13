import { useEffect, useRef, useState } from 'react'
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react'
import { Copy, Download, ExternalLink, Printer, QrCode } from 'lucide-react'
import { Button, Modal, useToast } from './ui'
import { download } from '../lib/download'
import { storage } from '../lib/storage'
import { print } from '../lib/print'
import { docs } from '../lib/docs'
import { readableOn } from './ui'

export function publicUrlFor(slug) {
  const base = import.meta.env.VITE_APP_URL || window.location.origin
  return `${base.replace(/\/$/, '')}/#/p/${slug}`
}

export default function QRPanel({ open, onClose, slug, name, title, colors, logo }) {
  const [fg, setFg] = useState(colors?.primary || '#12121A')
  const [bg, setBg] = useState('#FFFFFF')
  const [withLogo, setWithLogo] = useState(!!logo)
  const [busy, setBusy] = useState('')
  const canvasRef = useRef(null)
  const svgWrapRef = useRef(null)
  const cardRef = useRef(null)
  const toast = useToast()

  const url = slug ? publicUrlFor(slug) : ''
  const fgInk = readableOn(bg)

  useEffect(() => {
    if (open) {
      setFg(colors?.primary || '#12121A')
      setBg('#FFFFFF')
      setWithLogo(!!logo)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copied', 'success')
    } catch {
      toast(url, 'info')
    }
  }

  async function exportPng() {
    if (!canvasRef.current) return
    setBusy('png')
    try {
      const src = canvasRef.current
      const size = src.width
      const pad = Math.round(size * 0.08)
      const out = document.createElement('canvas')
      out.width = size + pad * 2
      out.height = size + pad * 2
      const ctx = out.getContext('2d')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, out.width, out.height)
      ctx.drawImage(src, pad, pad)
      if (withLogo && logo) {
        try {
          const img = await new Promise((resolve, reject) => {
            const i = new Image()
            i.crossOrigin = 'anonymous'
            i.onload = () => resolve(i)
            i.onerror = reject
            i.src = logo
          })
          const box = Math.round(size * 0.2)
          const x = pad + (size - box) / 2
          const y = pad + (size - box) / 2
          ctx.fillStyle = bg
          ctx.beginPath()
          ctx.roundRect(x - 8, y - 8, box + 16, box + 16, 14)
          ctx.fill()
          ctx.drawImage(img, x, y, box, box)
        } catch {
          toast('Logo could not be embedded — saved without it', 'error')
        }
      }
      const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'))
      const { url: fileUrl } = await storage.upload(blob, 'portfolio-qr.png')
      await download.saveFile(fileUrl, 'portfolio-qr.png')
    } catch {
      toast('The PNG could not be saved. Try the SVG instead.', 'error')
    } finally {
      setBusy('')
    }
  }

  async function exportSvg() {
    const svg = svgWrapRef.current?.querySelector('svg')
    if (!svg) return
    setBusy('svg')
    try {
      const clone = svg.cloneNode(true)
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      if (withLogo && logo) {
        const img = document.createElementNS('http://www.w3.org/2000/svg', 'image')
        const vb = clone.getAttribute('viewBox')?.split(' ') || ['0', '0', '256', '256']
        const w = Number(vb[2])
        const box = Math.round(w * 0.2)
        img.setAttribute('href', logo)
        img.setAttribute('x', String((w - box) / 2))
        img.setAttribute('y', String((w - box) / 2))
        img.setAttribute('width', String(box))
        img.setAttribute('height', String(box))
        clone.appendChild(img)
      }
      const text = new XMLSerializer().serializeToString(clone)
      const blob = new Blob([text], { type: 'image/svg+xml' })
      const { url: fileUrl } = await storage.upload(blob, 'portfolio-qr.svg')
      await download.saveFile(fileUrl, 'portfolio-qr.svg')
    } catch {
      toast('The SVG could not be saved', 'error')
    } finally {
      setBusy('')
    }
  }

  async function printCard() {
    if (cardRef.current) print.printElement(cardRef.current, { title: `${name || 'Portfolio'} — share card`, size: 'A6' })
  }

  async function downloadCard() {
    if (!cardRef.current) return
    setBusy('card')
    try {
      const file = await docs.pdfFromElement(cardRef.current, { filename: 'share-card.pdf', size: 'A6', margin: '0', fit: 'page' })
      await download.saveFile(file, 'share-card.pdf')
    } catch {
      toast('The share card could not be generated', 'error')
    } finally {
      setBusy('')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Your QR code"
      subtitle="Points at a permanent address — editing or renaming the portfolio never breaks it."
      footer={<Button variant="soft" onClick={onClose}>Done</Button>}
    >
      <div className="grid md:grid-cols-2 gap-5">
        <div>
          <div className="rounded-3xl p-5 grid place-items-center" style={{ background: bg, border: '1px solid var(--line)' }}>
            {url ? (
              <div style={{ position: 'relative' }}>
                <QRCodeCanvas
                  ref={canvasRef}
                  value={url}
                  size={512}
                  level={withLogo ? 'H' : 'M'}
                  bgColor={bg}
                  fgColor={fg}
                  marginSize={2}
                  style={{ width: '100%', maxWidth: 240, height: 'auto' }}
                />
                {withLogo && logo && (
                  <img
                    src={logo}
                    alt=""
                    className="absolute rounded-lg object-contain p-0.5"
                    style={{ width: '20%', height: '20%', left: '40%', top: '40%', background: bg }}
                  />
                )}
              </div>
            ) : (
              <div className="text-center py-10 text-[12.5px]" style={{ color: fgInk, opacity: 0.7 }}>
                <QrCode size={28} className="mx-auto mb-2" />
                Publish the portfolio first — the QR code needs a live address.
              </div>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="block">
              <span className="label">Code colour</span>
              <div className="flex items-center gap-2">
                <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="w-9 h-9 rounded-lg bg-transparent" style={{ border: '1px solid var(--line)' }} />
                <input className="input !py-1.5 !text-[12px]" value={fg} onChange={(e) => setFg(e.target.value)} />
              </div>
            </label>
            <label className="block">
              <span className="label">Background</span>
              <div className="flex items-center gap-2">
                <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="w-9 h-9 rounded-lg bg-transparent" style={{ border: '1px solid var(--line)' }} />
                <input className="input !py-1.5 !text-[12px]" value={bg} onChange={(e) => setBg(e.target.value)} />
              </div>
            </label>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setWithLogo((v) => !v)}
              disabled={!logo}
              className="chip disabled:opacity-40"
              style={withLogo && logo ? { background: 'rgb(var(--color-primary))', color: 'var(--on-primary)', borderColor: 'transparent' } : undefined}
            >
              {withLogo && logo ? '✓ ' : ''}Use my logo in the middle
            </button>
            {!logo && <span className="text-[11px] muted">Add a logo in Branding to use this</span>}
          </div>
          <p className="text-[11px] muted mt-2 leading-relaxed">
            Higher contrast scans more reliably — if a phone struggles, darken the code or lighten the background.
          </p>

          <div className="mt-3 flex items-center gap-2">
            <div className="input !py-2 truncate text-[12px] flex-1" style={{ color: 'var(--muted)' }}>{url || 'not published yet'}</div>
            <Button variant="soft" onClick={copy} disabled={!url} className="shrink-0 !px-3"><Copy size={15} /></Button>
            <Button variant="soft" onClick={() => url && window.open(url, '_blank')} disabled={!url} className="shrink-0 !px-3"><ExternalLink size={15} /></Button>
          </div>
        </div>

        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider muted mb-2">Download</div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" onClick={exportPng} loading={busy === 'png'} disabled={!url}>
              <Download size={15} /> PNG
            </Button>
            <Button variant="soft" onClick={exportSvg} loading={busy === 'svg'} disabled={!url}>
              <Download size={15} /> SVG
            </Button>
          </div>

          <div className="text-[11px] font-bold uppercase tracking-wider muted mt-5 mb-2">Share card</div>
          <div className="rounded-2xl p-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
            <div
              ref={cardRef}
              className="rounded-xl p-5 flex flex-col items-center text-center mx-auto"
              style={{ background: '#fff', color: '#111', width: '100%', maxWidth: 260 }}
            >
              <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>
                {name || 'Your Name'}
              </div>
              <div style={{ fontSize: 10.5, color: '#666', marginTop: 2 }}>{title || 'Developer'}</div>
              <div style={{ margin: '12px 0', background: '#fff', padding: 4 }}>
                {url ? <QRCodeSVG value={url} size={132} level="M" bgColor="#FFFFFF" fgColor={fg} /> : <div style={{ width: 132, height: 132, background: '#f2f2f2' }} />}
              </div>
              <div style={{ fontSize: 8.5, color: '#888', wordBreak: 'break-all' }}>{url.replace(/^https?:\/\//, '')}</div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3 justify-center">
              <Button variant="soft" className="!min-h-[36px] !py-1.5 text-xs" onClick={printCard}><Printer size={13} /> Print</Button>
              <Button variant="soft" className="!min-h-[36px] !py-1.5 text-xs" onClick={downloadCard} loading={busy === 'card'}>
                <Download size={13} /> PDF card
              </Button>
            </div>
          </div>
        </div>
      </div>
      {/* offscreen SVG target for export */}
      <div ref={svgWrapRef} style={{ position: 'absolute', left: -9999, top: 0, opacity: 0, pointerEvents: 'none' }}>
        {url && <QRCodeSVG value={url} size={512} level={withLogo ? 'H' : 'M'} bgColor={bg} fgColor={fg} marginSize={2} />}
      </div>
    </Modal>
  )
}
