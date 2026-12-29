import { describe as group, expect, it } from 'vitest'
// @ts-expect-error plain JavaScript shared with the Cloudflare function
import { describe, withSummary } from '../../functions/_stockMeta.js'
import html from '../../index.html?raw'

group('stock page summary', () => {
  it('writes the stock into the page a crawler reads', () => {
    const out = withSummary(html, describe('NABIL', { quote: { price: 500 }, session_date: '2026-12-29', fundamentals: { sector: 'Banking "A" $1' } }))
    expect(out).toContain('<title>NABIL share price, dividend and chart | Kitta</title>')
    expect(out).toContain('href="https://kitta.sudeepsigdel.com.np/stocks/NABIL"')
    expect(out).toContain('content="NABIL on NEPSE. Last price Rs 500 on 2026-12-29. Sector: Banking &quot;A&quot; $1.')
    expect(out).toContain('<h1>NABIL share price')
  })
})
