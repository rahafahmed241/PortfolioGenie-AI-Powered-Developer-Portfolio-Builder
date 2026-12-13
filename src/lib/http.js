/**
 * Outbound HTTP — same API the app used on Whacka. The app only calls public
 * APIs that allow browsers (the GitHub API), so requests go straight from the browser.
 *   const res = await http.fetch(url)       -> { status, contentType, body }   (any status)
 *   const json = await http.getJSON(url)    -> parsed JSON (throws on non-2xx, with .status)
 */
export const http = {
  async fetch(url, { method = 'GET', headers, body } = {}) {
    if (!url) throw new Error('http.fetch: "url" is required')
    let res
    try {
      res = await fetch(url, { method, headers, body })
    } catch (e) {
      const err = new Error('The request failed — check the connection')
      err.code = 'NETWORK'
      throw err
    }
    const text = await res.text()
    return { status: res.status, contentType: res.headers.get('content-type') || '', body: text }
  },

  async getJSON(url, options = {}) {
    const res = await this.fetch(url, { ...options, method: options.method || 'GET' })
    if (res.status < 200 || res.status >= 300) {
      const err = new Error(`Request failed (${res.status})`)
      err.status = res.status
      err.code = res.status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_FAILED'
      throw err
    }
    try {
      return JSON.parse(res.body)
    } catch {
      const err = new Error('The answer was not JSON')
      err.code = 'BAD_RESPONSE'
      throw err
    }
  },
}
