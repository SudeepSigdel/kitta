/**
 * Dividends, bonus and right shares a holder says they received. Every figure is an estimate
 * from what they entered; nothing here changes a holding on its own.
 */
import type { PriceAlert } from './alerts'
import type { OwnedShare } from './meroshare'
import type { Sale } from './portfolios'
import { dividend } from './nepseMath'

export interface ShareEvent {
  id: string
  symbol: string
  kind: 'cash' | 'bonus' | 'right'
  year: string
  /** Percent of the Rs 100 face value (cash), or of the shares held (bonus). */
  percent: number
  /** Cash and bonus: shares held on the book close. Right: shares bought. */
  shares: number
  /** Right shares: price paid for each. */
  price: number
  /** Set once the new shares have been added to the holding. */
  applied?: boolean
}

export function estimate(event: ShareEvent) {
  if (event.kind === 'cash') {
    const d = dividend(event.shares, 0, event.percent)
    return { cash: d.netCash, tax: d.tax, newShares: 0, paid: 0 }
  }
  if (event.kind === 'bonus') {
    const d = dividend(event.shares, event.percent, 0)
    // Fractions of a share are not handed out as shares.
    return { cash: 0, tax: d.tax, newShares: Math.floor(d.bonusShares + 1e-9), paid: 0 }
  }
  return { cash: 0, tax: 0, newShares: event.shares, paid: event.price }
}

/** The holding with new shares in it: the money put in, spread over more shares. */
export function withNewShares(holding: OwnedShare, newShares: number, paidEach: number): OwnedShare {
  const qty = holding.qty + newShares
  const wacc = (holding.wacc * holding.qty + paidEach * newShares) / qty
  return { symbol: holding.symbol, qty, wacc: Math.round(wacc * 100) / 100 }
}

export const cashReceived = (events: ShareEvent[], symbol: string) =>
  events.filter((e) => e.symbol === symbol).reduce((sum, e) => sum + estimate(e).cash, 0)

/**
 * What each share has cost once cash received is taken off. Not the WACC used for tax.
 * Null when some cash was paid on more shares than are held now: spreading it over the
 * shares left would understate their cost.
 */
export function costAfterCash(holding: OwnedShare, events: ShareEvent[]) {
  const sold = events.some((e) => e.symbol === holding.symbol && e.kind === 'cash' && e.shares > holding.qty)
  return sold ? null : (holding.wacc * holding.qty - cashReceived(events, holding.symbol)) / holding.qty
}

export interface Backup {
  app: 'kitta'
  version: 1
  shares: OwnedShare[]
  events: ShareEvent[]
  alerts: PriceAlert[]
  /** Absent in backups made before there were sales or more than one person. */
  sales?: Sale[]
  people?: Array<{ id: string; name: string; shares: OwnedShare[]; events: ShareEvent[]; sales: Sale[] }>
}

const isShare = (s: OwnedShare) => text(s?.symbol) && positive(s.qty) && positive(s.wacc)
const isSale = (s: Sale) =>
  text(s?.id) && text(s.symbol) && positive(s.qty) && positive(s.cost) && positive(s.price) && Number.isFinite(s.profit) && typeof s.date === 'string' 

const positive = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0
const text = (s: unknown) => typeof s === 'string' && s.length > 0

const notNegative = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0

/** Whole enough to show and to add up. */
export const isEvent = (e: ShareEvent) =>
  text(e?.symbol) && text(e.id) && ['cash', 'bonus', 'right'].includes(e.kind) && typeof e.year === 'string' &&
  positive(e.shares) && notNegative(e.percent) && notNegative(e.price)

/** A backup file as data, or null if it is not one we can trust whole. */
export function parseBackup(raw: string): Backup | null {
  try {
    const data = JSON.parse(raw)
    if (data?.app !== 'kitta' || data.version !== 1) return null
    const { shares, events, alerts } = data
    if (![shares, events, alerts].every(Array.isArray)) return null
    const sales = data.sales ?? []
    const people = data.people ?? []
    if (!Array.isArray(sales) || !Array.isArray(people)) return null
    const ok =
      shares.every(isShare) &&
      sales.every(isSale) &&
      people.every(
        (p: NonNullable<Backup['people']>[number]) =>
          // The id becomes part of a storage name.
          /^p[a-z0-9]{1,12}$/.test(p?.id) && text(p.name) &&
          [p.shares, p.events, p.sales].every(Array.isArray) &&
          p.shares.every(isShare) && p.events.every(isEvent) && p.sales.every(isSale)
      ) &&
      events.every(isEvent) &&
      alerts.every((a: PriceAlert) => text(a?.symbol) && positive(a.price) && ['above', 'below'].includes(a.direction))
    return ok ? (data as Backup) : null
  } catch {
    return null
  }
}
