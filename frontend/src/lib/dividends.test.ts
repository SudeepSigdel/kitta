import { describe, expect, it } from 'vitest'
import { withYield } from './dividends'

const row = { symbol: 'A', fiscal_year: '2082/2083', cash_pct: 10, bonus_pct: null, book_close: null, face_value: 100, checked: null }

describe('dividend yield', () => {
  it('is cash per share over price', () => expect(withYield([row], [{ symbol: 'A', price: 500 } as never])[0].yieldPct).toBe(2))
  it('is zero without a price or a face value', () => {
    expect(withYield([row], [])[0].yieldPct).toBe(0)
    expect(withYield([{ ...row, face_value: null }], [{ symbol: 'A', price: 500 } as never])[0].cash).toBe(0)
  })
})
