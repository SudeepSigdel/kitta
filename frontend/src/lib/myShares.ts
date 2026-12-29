import type { MarketQuote } from './marketApi'
import type { OwnedShare } from './meroshare'
import { DEFAULT_CGT, sellProceeds, type CgtRates } from './nepseMath'
import { beyondDailyLimit } from './limits'
import { keyFor } from './portfolios'

const STORAGE_KEY = 'my-shares'

export function loadShares(person = 'me'): OwnedShare[] {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(STORAGE_KEY, person)) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

/** False when the browser would not keep them. */
export function storeShares(shares: OwnedShare[], person = 'me'): boolean {
  try {
    localStorage.setItem(keyFor(STORAGE_KEY, person), JSON.stringify(shares))
    return true
  } catch {
    return false
  }
}

/** Says which holdings a total leaves out; null when it covers them all. */
export const missingPriceNote = (unpriced: string[], holdings: number) =>
  unpriced.length
    ? `${unpriced.length} of your ${holdings} holdings ${unpriced.length === 1 ? 'has' : 'have'} no price (${unpriced.join(', ')}), so ${unpriced.length === 1 ? 'it is' : 'they are'} left out of these figures.`
    : null

/** Holdings priced at current quotes; totals cover only the ones with a price. */
export function valueShares(shares: OwnedShare[], quotes: MarketQuote[], rates: CgtRates = DEFAULT_CGT) {
  const bySymbol = new Map(quotes.map((q) => [q.symbol, q]))
  const rows = shares.map((share) => {
    const quote = bySymbol.get(share.symbol)
    const sale = quote ? sellProceeds(quote.price, share.qty, share.wacc, false, rates) : null
    return {
      ...share,
      quote,
      cost: share.wacc * share.qty,
      value: quote ? quote.price * share.qty : null,
      today: quote?.change != null && !beyondDailyLimit(quote.change_pct) ? quote.change * share.qty : null,
      profit: sale?.profit ?? null,
    }
  })
  const priced = rows.filter((r) => r.value !== null)
  const sum = (key: 'cost' | 'value' | 'today' | 'profit') => priced.reduce((n, r) => n + (r[key] ?? 0), 0)
  const unpriced = rows.filter((r) => r.value === null).map((r) => r.symbol)
  const adjusted = priced.filter((r) => beyondDailyLimit(r.quote?.change_pct)).map((r) => r.symbol)
  // With no price for anything, a total of zero would be a lie; callers show a dash.
  return { rows, priced: priced.length, unpriced, adjusted, totals: { cost: sum('cost'), value: sum('value'), today: sum('today'), profit: sum('profit') } }
}
