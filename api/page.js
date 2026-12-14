// /api/page — opens a portfolio website the way a visitor would (headless Chromium,
// scripts on, so React/Vue sites render too), and answers what a reviewer needs:
// the page text, links, headings, simple accessibility and speed measurements,
// and two screenshots (desktop + phone) stored in the app's bucket.
//   { url } -> { url, finalUrl, title, description, lang, text, headings, links, checks, shots: { desktop, mobile } }
import { randomUUID } from 'node:crypto'
import dns from 'node:dns/promises'
import net from 'node:net'
import chromium from '@sparticuz/chromium'
import puppeteer from 'puppeteer-core'
import { admin, body, fail, send, httpError, onlyPost, rateLimit, clientIp, publicUrl, FILES_BUCKET } from './_lib.js'

const MAX_TEXT = 20_000

function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number)
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  }
  const v = ip.toLowerCase()
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') ||
    (v.startsWith('::ffff:') && privateIp(v.slice(7)))
}

function badHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true
  return net.isIP(h) ? privateIp(h) : false
}

async function checkUrl(raw) {
  let u
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    throw httpError(400, 'BAD_URL', 'That does not look like a website address')
  }
  if (!['http:', 'https:'].includes(u.protocol)) throw httpError(400, 'BAD_URL', 'Only http and https links can be reviewed')
  if (badHost(u.hostname)) throw httpError(400, 'BAD_URL', 'That address is not a public website')
  if (!net.isIP(u.hostname)) {
    const found = await dns.lookup(u.hostname, { all: true }).catch(() => [])
    if (!found.length) throw httpError(400, 'NOT_FOUND', 'That website could not be found — check the address')
    if (found.some((a) => privateIp(a.address))) throw httpError(400, 'BAD_URL', 'That address is not a public website')
  }
  return u
}

async function shoot(page, name) {
  const jpg = await page.screenshot({ type: 'jpeg', quality: 70, fullPage: false })
  const path = `review/${randomUUID()}-${name}.jpg`
  const { error } = await admin().storage.from(FILES_BUCKET).upload(path, Buffer.from(jpg), { contentType: 'image/jpeg' })
  if (error) return null
  return publicUrl(path)
}

export default async function handler(req, res) {
  if (!onlyPost(req, res)) return
  let browser = null
  try {
    rateLimit(`page:${clientIp(req)}`, 8, 60_000)
    const target = await checkUrl(String(body(req).url || '').trim())

    browser = await puppeteer.launch({
      args: process.env.CHROME_PATH ? ['--no-sandbox'] : chromium.args,
      defaultViewport: { width: 1280, height: 800 },
      executablePath: process.env.CHROME_PATH || (await chromium.executablePath()),
      headless: true,
    })
    const page = await browser.newPage()
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 PortfolioGenieReview/1.0')

    let bytes = 0
    let requests = 0
    await page.setRequestInterception(true)
    page.on('request', (r) => {
      try {
        const u = new URL(r.url())
        if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue()
        if (!['http:', 'https:'].includes(u.protocol) || badHost(u.hostname)) return r.abort()
        requests += 1
        return r.continue()
      } catch {
        return r.abort()
      }
    })
    page.on('response', async (r) => {
      const len = Number(r.headers()['content-length'])
      if (Number.isFinite(len)) bytes += len
    })

    // Core Web Vitals observers, installed before the page's own code runs.
    await page.evaluateOnNewDocument(() => {
      window.__pgVitals = { lcp: 0, cls: 0 }
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) window.__pgVitals.lcp = e.startTime
        }).observe({ type: 'largest-contentful-paint', buffered: true })
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) window.__pgVitals.cls += e.value
        }).observe({ type: 'layout-shift', buffered: true })
      } catch { /* older engine */ }
    })

    const started = Date.now()
    let status = 0
    try {
      const resp = await page.goto(target.href, { waitUntil: 'networkidle2', timeout: 25_000 })
      status = resp ? resp.status() : 0
    } catch (e) {
      if (!/timeout/i.test(String(e && e.message))) throw httpError(400, 'UNREACHABLE', 'The website did not open — check the link, or try again')
    }
    const loadMs = Date.now() - started
    if (status >= 400) throw httpError(400, 'UNREACHABLE', `The website answered with an error (${status})`)
    // Let client-side apps (React, Vue…) finish drawing: wait for real text, at most ~10 s.
    await page.waitForFunction(() => (document.body?.innerText || '').trim().length > 200, { timeout: 10_000 }).catch(() => {})
    await new Promise((r) => setTimeout(r, 600))

    const info = await page.evaluate((maxText) => {
      const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
      const meta = (n) => document.querySelector(`meta[name="${n}"], meta[property="${n}"]`)?.getAttribute('content') || ''
      const links = []
      const seen = new Set()
      for (const a of document.querySelectorAll('a[href]')) {
        const href = a.href
        if (!href || seen.has(href) || href.startsWith('javascript:')) continue
        seen.add(href)
        links.push({ text: clean(a.innerText || a.getAttribute('aria-label') || '').slice(0, 60), href })
        if (links.length >= 60) break
      }
      // WCAG 2.2 · 1.4.3 contrast: sample visible text against its solid background.
      const parse = (c) => {
        const m = String(c).match(/rgba?\(([^)]+)\)/)
        if (!m) return null
        const p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat)
        return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }
      }
      const lum = ({ r, g, b }) => {
        const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      const bgOf = (el) => {
        while (el && el.nodeType === 1) {
          const cs = getComputedStyle(el)
          if (cs.backgroundImage && cs.backgroundImage !== 'none') return null
          const c = parse(cs.backgroundColor)
          if (c && c.a > 0.9) return c
          el = el.parentElement
        }
        return { r: 255, g: 255, b: 255, a: 1 }
      }
      let checked = 0
      const lowContrast = []
      const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT)
      const seenEl = new Set()
      while (walker.nextNode() && checked < 300) {
        const t = walker.currentNode
        const el = t.parentElement
        if (!el || seenEl.has(el) || clean(t.textContent).length < 3) continue
        seenEl.add(el)
        const cs = getComputedStyle(el)
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.1) continue
        const rect = el.getBoundingClientRect()
        if (!rect.width || !rect.height) continue
        const fg = parse(cs.color)
        const bg = bgOf(el)
        if (!fg || !bg) continue
        checked += 1
        const l1 = lum(fg)
        const l2 = lum(bg)
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
        const size = parseFloat(cs.fontSize)
        const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700)
        if (ratio < (large ? 3 : 4.5)) lowContrast.push({ text: clean(t.textContent).slice(0, 50), ratio: Math.round(ratio * 100) / 100 })
      }
      const imgs = [...document.querySelectorAll('img')]
      const buttons = [...document.querySelectorAll('button, [role="button"]')]
      const inputs = [...document.querySelectorAll('input:not([type="hidden"]), textarea, select')]
      return {
        title: clean(document.title),
        description: clean(meta('description') || meta('og:description')),
        lang: document.documentElement.getAttribute('lang') || '',
        text: (document.body?.innerText || '').replace(/\n{3,}/g, '\n\n').trim().slice(0, maxText),
        headings: [...document.querySelectorAll('h1, h2, h3')].slice(0, 40).map((h) => `${h.tagName}: ${clean(h.innerText).slice(0, 90)}`),
        links,
        checks: {
          viewportMeta: !!document.querySelector('meta[name="viewport"]'),
          h1Count: document.querySelectorAll('h1').length,
          images: imgs.length,
          imagesWithoutAlt: imgs.filter((i) => !i.hasAttribute('alt')).length,
          buttonsWithoutName: buttons.filter((b) => !clean(b.innerText) && !b.getAttribute('aria-label') && !b.getAttribute('title')).length,
          inputsWithoutLabel: inputs.filter((i) => !i.labels?.length && !i.getAttribute('aria-label') && !i.getAttribute('placeholder')).length,
          landmarks: ['header', 'nav', 'main', 'footer'].filter((t) => document.querySelector(t)),
          smallestFontPx: Math.min(...[...document.querySelectorAll('p, li, span, a')].slice(0, 400).map((e) => parseFloat(getComputedStyle(e).fontSize)).filter((n) => n > 0), 99),
          contrastChecked: checked,
          contrastFailures: lowContrast.length,
          contrastExamples: lowContrast.slice(0, 4),
        },
        vitals: {
          fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0),
          lcpMs: Math.round(window.__pgVitals?.lcp || 0),
          cls: Math.round((window.__pgVitals?.cls || 0) * 1000) / 1000,
          domContentLoadedMs: Math.round(performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd || 0),
        },
        widthOverflow: document.documentElement.scrollWidth > window.innerWidth + 4,
      }
    }, MAX_TEXT)

    if (!info.text || info.text.length < 40) {
      throw httpError(422, 'EMPTY_PAGE', 'The page opened but had almost no text to read — is it the right link?')
    }

    const desktop = await shoot(page, 'desktop')
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
    await new Promise((r) => setTimeout(r, 700))
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 4)
    const mobile = await shoot(page, 'mobile')

    send(res, 200, {
      url: target.href,
      finalUrl: page.url(),
      title: info.title,
      description: info.description,
      lang: info.lang,
      text: info.text,
      headings: info.headings,
      links: info.links,
      checks: {
        ...info.checks,
        loadSeconds: Math.round(loadMs / 100) / 10,
        requests,
        transferKB: bytes ? Math.round(bytes / 1024) : null,
        https: target.protocol === 'https:',
        horizontalScrollDesktop: info.widthOverflow,
        horizontalScrollPhone: mobileOverflow,
        ...info.vitals,
      },
      shots: { desktop, mobile },
    })
  } catch (err) {
    fail(res, err)
  } finally {
    if (browser) await browser.close().catch(() => {})
  }
}
