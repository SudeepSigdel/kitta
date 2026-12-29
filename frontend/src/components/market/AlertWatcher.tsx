import { BellRing, X } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getAlerts, setAlerts, useAlerts } from '../../hooks/useAlerts'
import { useQuotes } from '../../hooks/useQuotes'
import { checkAlerts, sameAlert } from '../../lib/alerts'
import { formatPrice } from '../../lib/format'
import { isApp, notify, syncAlerts, syncReminders } from '../../lib/native'
import { useReminders } from '../../hooks/useReminders'
import { useWatchlist } from '../../hooks/useWatchlist'
import { loadShares } from '../../lib/myShares'
import { loadPeople } from '../../lib/portfolios'

/** Checks every saved alert against each new set of prices and lists the ones reached. */
export function AlertWatcher() {
  const snapshot = useQuotes()
  const alerts = useAlerts()

  useEffect(() => {
    void syncAlerts(alerts)
  }, [alerts])

  const reminders = useReminders()
  const { symbols: watched } = useWatchlist()
  // Holdings change on the My shares page, so they are read again after each navigation.
  const { pathname } = useLocation()
  useEffect(() => {
    if (!isApp) return
    const held = loadPeople().flatMap((p) => loadShares(p.id).map((s) => s.symbol))
    void syncReminders(reminders, [...new Set([...held, ...watched])])
  }, [reminders, watched, pathname])

  useEffect(() => {
    if (!snapshot) return
    const result = checkAlerts(getAlerts(), snapshot.quotes, Date.now())
    if (!result.fired.length) return
    setAlerts(result.alerts)
    for (const alert of result.fired) {
      void notify(`${alert.symbol} is at ${formatPrice(alert.firedPrice)}`, `Your alert: ${alert.direction} ${formatPrice(alert.price)}.`)
    }
  }, [snapshot, alerts.length])

  const fired = alerts.filter((a) => a.firedAt)
  return (
    <div role="status">
      {fired.map((alert) => (
        <p key={`${alert.symbol}-${alert.direction}-${alert.price}`} className="flex items-center gap-2 border-b border-blue-200 bg-blue-50 px-4 py-2 text-sm text-zinc-900 dark:border-blue-900 dark:bg-blue-950 dark:text-zinc-100">
          <BellRing aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="flex-1">
            <Link className="font-bold underline underline-offset-2" to={`/stocks/${alert.symbol}`}>{alert.symbol}</Link> reached{' '}
            {formatPrice(alert.firedPrice)} (your alert: {alert.direction} {formatPrice(alert.price)}).
          </span>
          <button type="button" aria-label={`Dismiss ${alert.symbol} alert`} onClick={() => setAlerts(getAlerts().filter((a) => !sameAlert(a, alert)))} className="rounded p-1">
            <X className="h-4 w-4" />
          </button>
        </p>
      ))}
    </div>
  )
}
