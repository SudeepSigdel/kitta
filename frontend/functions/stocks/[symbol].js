// Cloudflare Pages Function: a stock page's title and summary are written into the HTML, because
// search and AI crawlers often do not run the app's JavaScript.
import { describe, withSummary } from '../_stockMeta.js'

const API = 'https://kitta-api.sudeepsigdel.com.np'

export async function onRequestGet(context) {
  const page = await context.next()
  const symbol = String(context.params.symbol).toUpperCase()
  if (!/^[A-Z0-9]{1,12}$/.test(symbol) || !(page.headers.get('content-type') || '').includes('text/html')) return page
  let company
  try {
    const reply = await fetch(`${API}/api/companies/${symbol}`, {
      signal: AbortSignal.timeout(1500),
      cf: { cacheTtl: 300, cacheEverything: true },
    })
    if (!reply.ok) return page
    company = await reply.json()
  } catch {
    return page
  }
  const headers = new Headers(page.headers)
  headers.delete('content-length')
  headers.delete('etag')
  headers.set('cache-control', 'public, max-age=0, must-revalidate')
  return new Response(withSummary(await page.text(), describe(symbol, company)), { status: page.status, headers })
}
