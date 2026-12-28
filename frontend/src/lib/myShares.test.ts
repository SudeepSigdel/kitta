import { describe, expect, it } from 'vitest'
import { valueShares } from './myShares'

const held = [{ symbol: 'NABIL', qty: 10, wacc: 300 }]

describe('holdings without prices', () => {
  it('says nothing is priced, so a zero total is not shown as a value', () => {
    expect(valueShares(held, []).priced).toBe(0)
    expect(valueShares(held, [{ symbol: 'NABIL', price: 400, change: 1, change_pct: 0.2 } as never]).priced).toBe(1)
  })
})
