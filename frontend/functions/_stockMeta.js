const SITE = 'https://kitta.sudeepsigdel.com.np'
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function describe(symbol, company) {
  const price = company.quote?.price
  const sector = company.fundamentals?.sector
  const facts = [
    price ? `Last price Rs ${price}${company.session_date ? ` on ${company.session_date}` : ''}.` : '',
    sector ? `Sector: ${sector}.` : '',
  ].filter(Boolean)
  return {
    title: `${symbol} share price, dividend and chart | Kitta`,
    description: [`${symbol} on NEPSE.`, ...facts, 'Chart, dividend history and announcements.'].join(' '),
    url: `${SITE}/stocks/${symbol}`,
  }
}

export function withSummary(html, { title, description, url }) {
  // Replacer functions keep any "$" in the text from being read as a pattern.
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>\n    <link rel="canonical" href="${url}" />`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (_, a, b) => a + escape(description) + b)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, (_, a, b) => a + escape(title) + b)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, (_, a, b) => a + escape(description) + b)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, () => `<noscript><h1>${escape(title)}</h1><p>${escape(description)}</p><a href="/">Kitta home</a></noscript>`)
}
