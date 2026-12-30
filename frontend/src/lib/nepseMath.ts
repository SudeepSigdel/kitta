/**
 * NEPSE costs and corporate-action arithmetic for the calculators.
 * Fee rules mirror app/trading/fees.py and share the cases in tests/fixtures/fee_cases.json.
 * Capital gains rates are chosen by the user here; see CGT_CHOICES.
 */
const COMMISSION_TIERS: Array<[number, number]> = [
  [50_000, 0.0036],
  [500_000, 0.0033],
  [2_000_000, 0.0031],
  [10_000_000, 0.0027],
  [Infinity, 0.0024],
]
const MIN_COMMISSION = 10
const SEBON_RATE = 0.00015
const DP_CHARGE = 25
export interface CgtRates {
  short: number // held 365 days or less
  long: number
}

/** The newest first; older ones are kept for checking past bills. Mirrors CGT_SCHEDULE in app/trading/fees.py. */
export const CGT_CHOICES: Array<CgtRates & { label: string }> = [
  { label: 'From 22 September 2026', short: 0.05, long: 0.0375 },
  { label: '17 July to 21 September 2026', short: 0.1, long: 0.075 },
  { label: 'Until 16 July 2026', short: 0.075, long: 0.05 },
]
export const DEFAULT_CGT: CgtRates = CGT_CHOICES[0]
export const isLongTerm = (days: number) => days > 365
export const PAR_VALUE = 100
const DIVIDEND_TAX = 0.05

const commission = (value: number) =>
  Math.max(value * (COMMISSION_TIERS.find(([upper]) => value <= upper) as [number, number])[1], MIN_COMMISSION)

export function buyCost(price: number, qty: number) {
  const value = price * qty
  const broker = commission(value)
  const sebon = value * SEBON_RATE
  const total = value + broker + sebon
  return { value, broker, sebon, total, wacc: total / qty }
}

export function sellProceeds(price: number, qty: number, wacc: number, longTerm: boolean, rates: CgtRates = DEFAULT_CGT) {
  const value = price * qty
  const broker = commission(value)
  const sebon = value * SEBON_RATE
  const gain = value - broker - sebon - DP_CHARGE - wacc * qty
  const tax = gain > 0 ? gain * (longTerm ? rates.long : rates.short) : 0
  const received = value - broker - sebon - DP_CHARGE - tax
  return { value, broker, sebon, dp: DP_CHARGE, tax, received, profit: received - wacc * qty }
}

/** Lowest selling price that returns the money put in. */
export function breakEven(qty: number, wacc: number, rates: CgtRates = DEFAULT_CGT): number {
  let low = 0
  let high = wacc * 2 + 100
  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2
    if (sellProceeds(mid, qty, wacc, false, rates).profit >= 0) high = mid
    else low = mid
  }
  return high
}

/** Price after a book close for bonus and/or right shares (ratios as fractions, right issued at par). */
export function adjustedPrice(price: number, bonus: number, right: number): number {
  return (price + right * PAR_VALUE) / (1 + bonus + right)
}

/** What a declared dividend pays on `qty` shares, in percent of par. */
export function dividend(qty: number, bonusPct: number, cashPct: number) {
  const bonusShares = (qty * bonusPct) / 100
  const cash = (qty * PAR_VALUE * cashPct) / 100
  const tax = (qty * PAR_VALUE * (bonusPct + cashPct) * DIVIDEND_TAX) / 100
  return { bonusShares, cash, tax, netCash: cash - tax }
}
