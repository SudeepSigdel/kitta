import { describe, expect, it } from 'vitest'
import { DEFAULT_CGT } from './nepseMath'
import { keyFor, sell, undoSale } from './portfolios'

const held = { symbol: 'NABIL', qty: 100, wacc: 500 }

describe('selling', () => {
  it('leaves the rest at the same cost and records the profit after tax', () => {
    const result = sell(held, 40, 600, false, DEFAULT_CGT, '2026-12-30')!
    expect(result.left).toEqual({ symbol: 'NABIL', qty: 60, wacc: 500 })
    expect(result.sale.profit).toBeGreaterThan(0)
    expect(result.sale.profit).toBeLessThan(4000)
    expect(undoSale(result.left!, result.sale)).toEqual(held)
  })
  it('removes a holding sold out, and can bring it back', () => {
    const result = sell(held, 100, 450, false, DEFAULT_CGT, '2026-12-30')!
    expect(result.left).toBeNull()
    expect(result.sale.profit).toBeLessThan(-5000)
    expect(undoSale(undefined, result.sale)).toEqual(held)
  })
  it('refuses more than is held', () => expect(sell(held, 101, 600, false, DEFAULT_CGT, '2026-12-30')).toBeNull())
  it('keeps the old storage names for the first person', () => {
    expect([keyFor('my-shares', 'me'), keyFor('my-shares', 'p1')]).toEqual(['my-shares', 'my-shares:p1'])
  })
})
