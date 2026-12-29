/** Several people's shares on one device, and what each of them has sold. Nothing is uploaded. */
import type { OwnedShare } from './meroshare'
import { sellProceeds, type CgtRates } from './nepseMath'
import { withNewShares } from './shareEvents'

export interface Person {
  id: string
  name: string
}

export interface Sale {
  id: string
  symbol: string
  qty: number
  /** What each share had cost (WACC) when it was sold. */
  cost: number
  price: number
  longTerm: boolean
  date: string
  /** After broker fees and tax, at the rates chosen when it was recorded. */
  profit: number
}

export const ME: Person = { id: 'me', name: 'Me' }

/** The first person keeps the keys used before there could be more than one. */
export const keyFor = (base: string, id: string) => (id === ME.id ? base : `${base}:${id}`)

export function readList<T>(key: string): T[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

/** False when the browser would not keep it. */
export function writeList(key: string, items: unknown[]): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(items))
    return true
  } catch {
    return false
  }
}

export function loadPeople(): Person[] {
  const others = readList<Person>('portfolio-people').filter((p) => p?.id && p.name && p.id !== ME.id)
  return [ME, ...others]
}

export const storePeople = (people: Person[]) => writeList('portfolio-people', people.filter((p) => p.id !== ME.id))

/** The holding left after a sale (null when all of it went) and the record of the sale. */
export function sell(holding: OwnedShare, qty: number, price: number, longTerm: boolean, rates: CgtRates, date: string) {
  if (!(qty > 0) || qty > holding.qty || !(price > 0)) return null
  const { profit } = sellProceeds(price, qty, holding.wacc, longTerm, rates)
  const sale: Sale = { id: `${date}-${holding.symbol}-${Math.random().toString(36).slice(2, 8)}`, symbol: holding.symbol, qty, cost: holding.wacc, price, longTerm, date, profit }
  // Selling does not change what the remaining shares cost.
  return { left: qty === holding.qty ? null : { ...holding, qty: holding.qty - qty }, sale }
}

/** Puts a mistaken sale's shares back at the cost they left with. */
export const undoSale = (holding: OwnedShare | undefined, sale: Sale): OwnedShare =>
  holding ? withNewShares(holding, sale.qty, sale.cost) : { symbol: sale.symbol, qty: sale.qty, wacc: sale.cost }
