// /api/pdf — turns an HTML sheet (uploaded by the page to storage) into a PDF with
// headless Chromium, stores the PDF in the app's bucket and answers its file ref.
//   { htmlPath: 'uploads/<who>/render-<id>.html', filename, pageNumbers? }
//   -> { url, bucket, path, filename, sizeBytes }
import { randomUUID } from 'node:crypto'
import chromium from '@sparticuz/chromium'
import puppeteer from 'puppeteer-core'
import { admin, body, fail, send, httpError, onlyPost, rateLimit, clientIp, publicUrl, FILES_BUCKET } from './_lib.js'

function safeFilename(name) {
  const n = String(name || 'document.pdf').split(/[\\/]/).pop().replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-80)
  return n.toLowerCase().endsWith('.pdf') ? n : `${n || 'document'}.pdf`
}

async function launch() {
  const local = process.env.CHROME_PATH // for `vercel dev` on your own computer (optional)
  return puppeteer.launch({
    args: local ? ['--no-sandbox'] : chromium.args,
    defaultViewport: { width: 1240, height: 1754 },
    executablePath: local || (await chromium.executablePath()),
    headless: true,
  })
}

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return
  let browser = null
  try {
    rateLimit(`pdf:${clientIp(req)}`, 20, 60_000)
    const b = body(req)
    const htmlPath = String(b.htmlPath || '')
    if (!/^uploads\/[A-Za-z0-9_-]+\/render-[A-Za-z0-9-]+\.html$/.test(htmlPath)) {
      throw httpError(400, 'BAD_REQUEST', 'htmlPath is not a sheet uploaded by the app')
    }
    const { data: file, error } = await admin().storage.from(FILES_BUCKET).download(htmlPath)
    if (error || !file) throw httpError(404, 'NOT_FOUND', 'The sheet to render was not found')
    const html = await file.text()

    browser = await launch()
    const page = await browser.newPage()
    // The sheet is self-contained (images and fonts inlined). Nothing in it runs:
    // scripts off, and only https / data / blob resources may load.
    await page.setJavaScriptEnabled(false)
    await page.setRequestInterception(true)
    page.on('request', (r) => {
      const u = r.url()
      if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('https://') || u === 'about:blank') r.continue()
      else r.abort()
    })
    await page.setContent(html, { waitUntil: ['load', 'networkidle0'], timeout: 40_000 })
    await page.evaluateHandle('document.fonts && document.fonts.ready').catch(() => {})

    const pdf = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
      format: 'A4',
      ...(b.pageNumbers
        ? {
            displayHeaderFooter: true,
            headerTemplate: '<span></span>',
            footerTemplate: '<div style="width:100%;font-size:8px;color:#64748b;text-align:center;font-family:Arial,sans-serif">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
            margin: { top: '18mm', bottom: '20mm', left: '16mm', right: '16mm' },
          }
        : {}),
    })

    const filename = safeFilename(b.filename)
    const path = `docs/${randomUUID()}-${filename}`
    const up = await admin().storage.from(FILES_BUCKET).upload(path, Buffer.from(pdf), { contentType: 'application/pdf' })
    if (up.error) throw httpError(500, 'SERVER_ERROR', `Could not store the PDF: ${up.error.message}`)
    admin().storage.from(FILES_BUCKET).remove([htmlPath]).catch(() => {})

    send(res, 200, { url: publicUrl(path), bucket: FILES_BUCKET, path, filename, sizeBytes: pdf.length })
  } catch (err) {
    fail(res, err)
  } finally {
    if (browser) await browser.close().catch(() => {})
  }
}
