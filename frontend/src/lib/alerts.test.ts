import { describe, expect, it } from 'vitest'
import { checkAlerts, type PriceAlert } from './alerts'
import { valueShares } from './myShares'

const above: PriceAlert = { symbol: 'NABIL', direction: 'above', price: 600 }
const below: PriceAlert = { symbol: 'NABIL', direction: 'below', price: 500 }
const at = (price: number) => [{ symbol: 'NABIL', price }]

describe('price alerts', () => {
  it('stays quiet between the two prices', () => {
    expect(checkAlerts([above, below], at(550), 1).fired).toEqual([])
  })
  it('fires on the exact price, in its own direction only', () => {
    expect(checkAlerts([above, below], at(600), 1).fired).toMatchObject([{ direction: 'above', firedPrice: 600 }])
    expect(checkAlerts([above, below], at(500), 1).fired).toMatchObject([{ direction: 'below' }])
  })
  it('fires once', () => {
    const first = checkAlerts([above], at(700), 1)
    expect(checkAlerts(first.alerts, at(800), 2).fired).toEqual([])
  })
  it('ignores a missing or zero price', () => {
    expect(checkAlerts([below], [], 1).fired).toEqual([])
    expect(checkAlerts([below], at(0), 1).fired).toEqual([])
  })
  it('does not fire on a price no ordinary day can reach', () => {
    expect(checkAlerts([below], [{ symbol: 'NABIL', price: 400, change_pct: -30 }], 1).fired).toEqual([])
    expect(checkAlerts([below], [{ symbol: 'NABIL', price: 450, change_pct: -15 }], 1).fired).toHaveLength(1)
  })
})

describe('my shares today', () => {
  const quote = (change: number, change_pct: number) => ({ symbol: 'NABIL', price: 400, change, change_pct }) as never
  const held = [{ symbol: 'NABIL', qty: 10, wacc: 300 }]
  it('leaves an adjusted price out of the day, and keeps a real 15% fall in', () => {
    expect(valueShares(held, [quote(-170, -30)]).totals.today).toBe(0)
    expect(valueShares(held, [quote(-70, -14.96)]).totals.today).toBe(-700)
  })
})
