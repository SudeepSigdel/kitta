import { beyondDailyLimit } from './limits'

/** Price alerts kept on this device and checked while Kitta is open. */
export interface PriceAlert {
  symbol: string
  direction: 'above' | 'below'
  price: number
  /** Set once, when the price first crosses; the alert then stays quiet. */
  firedAt?: number
  firedPrice?: number
}

export const sameAlert = (a: PriceAlert, b: PriceAlert) =>
  a.symbol === b.symbol && a.direction === b.direction && a.price === b.price

export const reached = (alert: PriceAlert, price: number) =>
  alert.direction === 'above' ? price >= alert.price : price <= alert.price

/** Marks alerts whose price has been reached. `fired` holds only the ones that are new. */
export function checkAlerts(alerts: PriceAlert[], quotes: Array<{ symbol: string; price: number; change_pct?: number | null }>, now: number) {
  // An adjusted price has not "fallen" to anyone's target, so it is left out.
  const prices = new Map(quotes.filter((q) => !beyondDailyLimit(q.change_pct)).map((q) => [q.symbol, q.price]))
  const fired: PriceAlert[] = []
  const next = alerts.map((alert) => {
    const price = prices.get(alert.symbol)
    if (alert.firedAt || price === undefined || !(price > 0) || !reached(alert, price)) return alert
    const done = { ...alert, firedAt: now, firedPrice: price }
    fired.push(done)
    return done
  })
  return { alerts: next, fired }
}
