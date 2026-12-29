import { useState, type FormEvent } from 'react'
import { getAlerts, setAlerts, useAlerts } from '../../hooks/useAlerts'
import { useQuotes } from '../../hooks/useQuotes'
import { sameAlert, type PriceAlert } from '../../lib/alerts'
import { formatPrice } from '../../lib/format'
import { askToNotify, isApp } from '../../lib/native'
import { Panel } from './Panel'

const field = 'rounded-lg bg-zinc-100 px-2 py-1.5 text-sm text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'

export function AlertPanel({ symbol }: { symbol: string }) {
  const alerts = useAlerts().filter((a) => a.symbol === symbol && !a.firedAt)
  const price = useQuotes()?.quotes.find((q) => q.symbol === symbol)?.price
  const [target, setTarget] = useState('')

  const add = (event: FormEvent) => {
    event.preventDefault()
    const value = Number(target)
    if (!(value > 0) || price === undefined) return
    const alert: PriceAlert = { symbol, direction: value >= price ? 'above' : 'below', price: value }
    setAlerts([...getAlerts().filter((a) => !sameAlert(a, alert)), alert])
    setTarget('')
    // Asked here, in answer to the user's own action, never on page load.
    void askToNotify()
  }

  if (price === undefined) return null
  return (
    <Panel title="Price alert" caption={`${symbol} is at ${formatPrice(price)}`}>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
          Tell me when the price reaches
          <input type="number" step="0.1" min="0.1" required value={target} onChange={(e) => setTarget(e.target.value)} className={`${field} w-40`} />
        </label>
        <button type="submit" className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-bold text-white dark:bg-white dark:text-zinc-900">
          Set alert
        </button>
      </form>
      <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
        {isApp
          ? 'Checked about every 15 minutes while the app is closed. Some phones delay this to save battery.'
          : 'Alerts work while Kitta is open in this browser.'}
      </p>
      {alerts.length > 0 && (
        <ul className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">
          {alerts.map((a) => (
            <li key={`${a.direction}-${a.price}`} className="flex items-center gap-3">
              <span>When {a.direction === 'above' ? 'it rises to' : 'it falls to'} {formatPrice(a.price)}</span>
              <button type="button" className="font-bold underline underline-offset-2" onClick={() => setAlerts(getAlerts().filter((x) => !sameAlert(x, a)))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 max-w-prose text-xs text-zinc-600 dark:text-zinc-400">
        Saved on this device and checked about once a minute, only while Kitta is open. It cannot reach you when the app is closed.
      </p>
    </Panel>
  )
}
