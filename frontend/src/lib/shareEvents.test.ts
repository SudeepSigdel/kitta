import { describe, expect, it } from 'vitest'
import { costAfterCash, estimate, parseBackup, withNewShares, type ShareEvent } from './shareEvents'

const event = (over: Partial<ShareEvent>): ShareEvent => ({ id: '1', symbol: 'NABIL', kind: 'cash', year: '082-083', percent: 10, shares: 100, price: 0, ...over })
const holding = { symbol: 'NABIL', qty: 100, wacc: 500 }

describe('dividends, bonus and rights', () => {
  it('pays cash on the Rs 100 face value, less 5% tax', () => {
    expect(estimate(event({}))).toMatchObject({ cash: 950, tax: 50 })
  })
  it('gives whole bonus shares only', () => {
    expect(estimate(event({ kind: 'bonus', percent: 5, shares: 110 })).newShares).toBe(5)
    expect(estimate(event({ kind: 'bonus', percent: 7, shares: 100 })).newShares).toBe(7)
  })
  it('spreads the same money over more shares after a bonus, and adds what rights cost', () => {
    expect(withNewShares(holding, 25, 0)).toEqual({ symbol: 'NABIL', qty: 125, wacc: 400 })
    expect(withNewShares(holding, 100, 100)).toEqual({ symbol: 'NABIL', qty: 200, wacc: 300 })
  })
  it('takes cash received off the cost per share, for this stock only', () => {
    expect(costAfterCash(holding, [event({}), event({ symbol: 'ADBL' })])).toBe(490.5)
  })
})

describe('backup file', () => {
  const good = { app: 'kitta', version: 1, shares: [holding], events: [event({})], alerts: [] }
  it('reads its own', () => expect(parseBackup(JSON.stringify(good))).toEqual(good))
  it.each([
    'not json',
    '{}',
    JSON.stringify({ ...good, app: 'other' }),
    JSON.stringify({ ...good, shares: [{ symbol: 'X', qty: -1, wacc: 5 }] }),
    JSON.stringify({ ...good, events: [{ symbol: 'X' }] }),
  ])('refuses %s', (raw) => expect(parseBackup(raw)).toBeNull())
})
