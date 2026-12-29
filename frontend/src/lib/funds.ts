/** Mutual fund net asset values, set against today's price. */
import { api } from './api'
import type { MarketQuote } from './marketApi'

export interface Fund {
  symbol: string
  name: string
  weekly_nav: number | null
  weekly_date: string | null
  monthly_nav: number | null
  monthly_period: string | null
  close: number | null
}

export const fetchFunds = async () => (await api.get<{ checked: string | null; funds: Fund[] }>('/api/funds')).data

/** The weekly value is the newer one; the biggest discounts come first. */
export function fundRows(funds: Fund[], quotes: MarketQuote[]) {
  const prices = new Map(quotes.map((q) => [q.symbol, q.price]))
  return funds
    .flatMap((f) => {
      const nav = f.weekly_nav ?? f.monthly_nav
      if (!nav) return []
      const price = prices.get(f.symbol) ?? f.close
      return [{
        symbol: f.symbol, name: f.name, nav, price,
        gap: price ? (price / nav - 1) * 100 : null,
        asOf: f.weekly_nav ? f.weekly_date : null,
        period: f.weekly_nav ? null : f.monthly_period,
      }]
    })
    .sort((a, b) => (a.gap ?? Infinity) - (b.gap ?? Infinity))
}
