/**
 * Save a file to the person's device — same API the app used on Whacka.
 *   await download.saveFile(fileRefOrUrl, 'name.pdf')
 * A file ref is { url } or { bucket, path } (from storage.upload / docs.pdf), or a Blob.
 */
import { publicUrl } from './storage'

function urlOf(target) {
  if (!target) return null
  if (typeof target === 'string') return target
  if (target.url) return target.url
  if (target.path) return publicUrl(target.path, target.bucket)
  return null
}

function clickDownload(href, filename) {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => a.remove(), 0)
}

export const download = {
  async saveFile(target, filename = 'download') {
    let blob = target instanceof Blob ? target : target && target.blob instanceof Blob ? target.blob : null
    if (!blob) {
      const url = urlOf(target)
      if (!url) throw new Error('download.saveFile: nothing to download')
      try {
        const res = await fetch(url)
        if (!res.ok) throw Object.assign(new Error(`Download fetch failed (${res.status})`), { status: res.status })
        blob = await res.blob()
      } catch (e) {
        // A host that does not allow reading its files from a page: open it instead.
        window.open(url, '_blank', 'noopener')
        return { ok: true, method: 'open' }
      }
    }
    const href = URL.createObjectURL(blob)
    clickDownload(href, filename)
    setTimeout(() => URL.revokeObjectURL(href), 60_000)
    return { ok: true, method: 'anchor' }
  },

  async saveImage(url, filename = 'image.png') {
    return download.saveFile(url, filename)
  },
}
