import { describe, expect, it } from 'vitest'
import { missingPriceNote, valueShares } from './myShares'

const held = [{ symbol: 'NABIL', qty: 10, wacc: 300 }]

describe('holdings without prices', () => {
  it('says nothing is priced, so a zero total is not shown as a value', () => {
    expect(valueShares(held, []).priced).toBe(0)
    expect(valueShares(held, [{ symbol: 'NABIL', price: 400, change: 1, change_pct: 0.2 } as never]).priced).toBe(1)
  })
})

describe('totals that leave holdings out', () => {
  const quote = (symbol: string, change_pct: number) => ({ symbol, price: 400, change: 1, change_pct }) as never
  const three = ['NABIL', 'HBL', 'ADBL'].map((symbol) => ({ symbol, qty: 10, wacc: 300 }))

  it('names the ones with no price', () => {
    const { unpriced, totals } = valueShares(three, [quote('NABIL', 1)])
    expect(unpriced).toEqual(['HBL', 'ADBL'])
    expect(totals).toMatchObject({ value: 4000, cost: 3000 })
    expect(missingPriceNote(unpriced, 3)).toBe('2 of your 3 holdings have no price (HBL, ADBL), so they are left out of these figures.')
  })
  it('names adjusted prices left out of today', () => {
    const { adjusted, totals } = valueShares(three.slice(0, 2), [quote('NABIL', 1), quote('HBL', -40)])
    expect(adjusted).toEqual(['HBL'])
    expect(totals.today).toBe(10)
  })
  it('says nothing when every holding is priced', () => {
    expect(missingPriceNote([], 3)).toBeNull()
  })
})
