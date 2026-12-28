/**
 * Read holdings out of a CSV exported from Meroshare.
 *
 * The "My WACC" report carries quantity and average cost, which is what profit
 * needs. The transaction history has no prices, so it is rejected with a reason.
 */
export interface OwnedShare {
  symbol: string
  qty: number
  wacc: number
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const source = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    if (quoted) {
      if (ch !== '"') cell += ch
      else if (source[i + 1] === '"') { cell += '"'; i += 1 }
      else quoted = false
    } else if (ch === '"') quoted = true
    else if (ch === ',' || ch === '\t') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i += 1
      row.push(cell); cell = ''
      rows.push(row); row = []
    } else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean))
}

const toNumber = (value: string | undefined) => Number((value ?? '').replace(/,/g, ''))

export function parseHoldings(text: string): { holdings: OwnedShare[]; error: string | null } {
  const [header, ...rows] = parseCsv(text)
  if (!header) return { holdings: [], error: 'That file is empty.' }
  const column = (pattern: RegExp) => header.findIndex((h) => pattern.test(h))

  if (column(/history description|credit quantity/i) >= 0) {
    return {
      holdings: [],
      error: 'This is the transaction history, which has no prices. In Meroshare, export the "My WACC" report instead.',
    }
  }

  const symbol = column(/scrip|symbol/i)
  const qty = column(/quantity|kitta|qty|current balance/i)
  const wacc = column(/wacc rate|wacc$|^rate|average/i)
  if (symbol < 0 || qty < 0 || wacc < 0) {
    return { holdings: [], error: 'Could not find the scrip, quantity and WACC rate columns in that file.' }
  }

  const bySymbol = new Map<string, OwnedShare>()
  for (const row of rows) {
    const item = { symbol: (row[symbol] ?? '').toUpperCase(), qty: toNumber(row[qty]), wacc: toNumber(row[wacc]) }
    if (/^[A-Z0-9/]{1,15}$/.test(item.symbol) && item.qty > 0 && item.wacc > 0) bySymbol.set(item.symbol, item)
  }
  const holdings = [...bySymbol.values()]
  return { holdings, error: holdings.length ? null : 'No holdings found in that file.' }
}
