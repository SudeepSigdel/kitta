import { describe, expect, it } from 'vitest'
import { checkAlerts, type PriceAlert } from './alerts'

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
})
