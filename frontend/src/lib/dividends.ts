import { api } from './api'
import type { MarketQuote } from './marketApi'

export interface Dividend {
  symbol: string
  fiscal_year: string
  cash_pct: number | null
  bonus_pct: number | null
  book_close: string | null
  face_value: number | null
  checked: string | null
}

export const fetchDividends = async () => (await api.get<{ dividends: Dividend[] }>('/api/dividends')).data.dividends

/** Cash per share against today's price. A past payment says nothing about the next one. */
export function withYield(dividends: Dividend[], quotes: MarketQuote[]) {
  const prices = new Map(quotes.map((q) => [q.symbol, q.price]))
  return dividends.map((d) => {
    const price = prices.get(d.symbol)
    const cash = d.face_value && d.cash_pct ? (d.face_value * d.cash_pct) / 100 : 0
    return { ...d, price: price ?? null, cash, yieldPct: price && cash ? (cash / price) * 100 : 0 }
  })
}
