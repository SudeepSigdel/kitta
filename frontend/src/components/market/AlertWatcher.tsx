import { BellRing, X } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getAlerts, setAlerts, useAlerts } from '../../hooks/useAlerts'
import { useQuotes } from '../../hooks/useQuotes'
import { checkAlerts, sameAlert } from '../../lib/alerts'
import { formatPrice } from '../../lib/format'

/** Checks every saved alert against each new set of prices and lists the ones reached. */
export function AlertWatcher() {
  const snapshot = useQuotes()
  const alerts = useAlerts()

  useEffect(() => {
    if (!snapshot) return
    const result = checkAlerts(getAlerts(), snapshot.quotes, Date.now())
    if (!result.fired.length) return
    setAlerts(result.alerts)
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      for (const alert of result.fired) {
        try {
          new Notification(`${alert.symbol} is at ${formatPrice(alert.firedPrice)}`, {
            body: `Your alert: ${alert.direction} ${formatPrice(alert.price)}.`,
          })
        } catch {
          // Some phones only allow notifications from a service worker; the banner still shows.
        }
      }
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
