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
  it('gives no cost per share once shares that earned the cash have been sold', () => {
    expect(costAfterCash({ ...holding, qty: 1 }, [event({})])).toBeNull()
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

describe('backup round trip and old or damaged files', () => {
  const full = {
    app: 'kitta' as const,
    version: 1 as const,
    shares: [holding, { symbol: 'ADBL', qty: 12.5, wacc: 301.07 }],
    events: [event({ applied: true }), event({ id: '2', kind: 'right', shares: 20, price: 100, year: '' })],
    alerts: [{ symbol: 'NABIL', direction: 'above' as const, price: 600, firedAt: 5, firedPrice: 601 }],
  }
  it('gives back identical data', () => {
    expect(parseBackup(JSON.stringify(full, null, 2))).toEqual(full)
  })
  it('refuses a file cut short', () => {
    expect(parseBackup(JSON.stringify(full).slice(0, -20))).toBeNull()
  })
  it.each([{ percent: 'ten' }, { price: -1 }, { year: { bad: true } }, { percent: null }])('refuses an entry with %o', (bad) => {
    expect(parseBackup(JSON.stringify({ ...full, events: [{ ...full.events[0], ...bad }] }))).toBeNull()
  })
  // There is no earlier backup version; these are the shapes someone might try instead.
  it.each([
    ['a bare list of holdings, as the browser stores them', JSON.stringify(full.shares)],
    ['a version this app does not know', JSON.stringify({ ...full, version: 2 })],
    ['a file with no entries list', JSON.stringify({ app: 'kitta', version: 1, shares: [], alerts: [] })],
  ])('refuses %s', (_name, raw) => expect(parseBackup(raw)).toBeNull())
})
