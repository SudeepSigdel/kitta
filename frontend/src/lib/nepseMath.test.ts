import { describe, expect, it } from 'vitest'
import cases from '../../../tests/fixtures/fee_cases.json'
import { CGT_CHOICES, DEFAULT_CGT, breakEven, buyCost, isLongTerm, sellProceeds } from './nepseMath'

describe('sale proceeds agree with the server (shared cases)', () => {
  it.each(cases)('$name', (c) => {
    const sale = sellProceeds(c.price, c.qty, c.wacc, isLongTerm(c.days), { short: c.short, long: c.long })
    expect(sale.broker).toBeCloseTo(c.broker, 1)
    expect(sale.sebon).toBeCloseTo(c.sebon, 1)
    expect(sale.tax).toBeCloseTo(c.tax, 1)
    expect(sale.received).toBeCloseTo(c.received, 1)
  })
})

describe('chosen rates', () => {
  it('counts exactly 365 days as short term', () => {
    expect(isLongTerm(365)).toBe(false)
    expect(isLongTerm(366)).toBe(true)
  })
  it('defaults to the newest reported pair', () => {
    expect(DEFAULT_CGT).toMatchObject({ short: 0.05, long: 0.0375 })
  })
  it('changes the result when the rate changes', () => {
    const [newest, middle] = CGT_CHOICES
    expect(sellProceeds(600, 100, 500, false, newest).received).toBeGreaterThan(sellProceeds(600, 100, 500, false, middle).received)
  })
  it('breaks even at a price that returns the money put in', () => {
    const { wacc } = buyCost(500, 100)
    expect(sellProceeds(breakEven(100, wacc), 100, wacc, false).profit).toBeCloseTo(0, 1)
  })
})
