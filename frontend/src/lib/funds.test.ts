import { describe, expect, it } from 'vitest'
import { fundRows, type Fund } from './funds'

const fund = (symbol: string, weekly: number | null, monthly: number | null, close: number | null): Fund => ({
  symbol, name: symbol, weekly_nav: weekly, weekly_date: '2026-12-11', monthly_nav: monthly, monthly_period: 'Kartik 2083', close,
})

describe('fund discounts', () => {
  it('uses the live price, then the stored close, and puts the cheapest first', () => {
    const rows = fundRows([fund('A', 10, 9, 11), fund('B', null, 10, 9)], [{ symbol: 'A', price: 8 } as never])
    expect(rows.map((r) => [r.symbol, Math.round(r.gap as number), r.period])).toEqual([['A', -20, null], ['B', -10, 'Kartik 2083']])
  })
  it('leaves out a fund with no value', () => expect(fundRows([fund('C', null, null, 9)], [])).toEqual([]))
})
