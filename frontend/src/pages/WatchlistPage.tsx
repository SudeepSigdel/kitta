import { Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { useAuth } from '../context/AuthContext'
import { useQuotes } from '../hooks/useQuotes'
import { useWatchlist } from '../hooks/useWatchlist'
import { formatDate, formatPrice } from '../lib/format'
import { formatDayChange } from '../lib/limits'
import { changeClass, formatCompactMoney } from '../lib/marketFormat'

const muted = 'text-zinc-600 dark:text-zinc-400'

export function WatchlistPage() {
  const { symbols, remove, loading, loadError, saveError, reload } = useWatchlist()
  const { isAuthenticated } = useAuth()
  const snapshot = useQuotes()
  const quotes = new Map(snapshot?.quotes.map((q) => [q.symbol, q]))

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Watchlist</h1>
        <p className={`mt-1 text-sm ${muted}`}>
          {isAuthenticated ? 'Saved to your account.' : 'Kept in this browser. No account needed.'}
          {snapshot && ` Prices of ${formatDate(snapshot.session_date)}.`}
        </p>
      </header>

      {saveError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{saveError}</p>}

      {loadError ? (
        <ErrorState message="Your watchlist could not be read." onRetry={reload} />
      ) : loading && !symbols.length ? (
        <p role="status" className={`text-sm ${muted}`}>Loading watchlist…</p>
      ) : !symbols.length ? (
        <EmptyState icon={Star} title="Your watchlist is empty" description="Open any share and press the star beside its name." />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className={`text-left text-xs ${muted}`}>
              <th className="py-2 pr-3 font-medium">Share</th>
              <th className="py-2 pr-3 text-right font-medium">Price</th>
              <th className="py-2 pr-3 text-right font-medium">Today</th>
              <th className="hidden py-2 pr-3 text-right font-medium sm:table-cell">Turnover</th>
              <th className="py-2 text-right"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody className="text-zinc-900 dark:text-zinc-100">
            {symbols.map((symbol) => {
              const quote = quotes.get(symbol)
              return (
                <tr key={symbol} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="py-2.5 pr-3"><Link to={`/stocks/${symbol}`} className="font-bold hover:underline">{symbol}</Link></td>
                  <td className="py-2.5 pr-3 text-right">{formatPrice(quote?.price)}</td>
                  <td className={`py-2.5 pr-3 text-right font-bold ${changeClass(quote?.change_pct)}`}>{formatDayChange(quote?.change_pct, 2)}</td>
                  <td className="hidden py-2.5 pr-3 text-right sm:table-cell">{quote ? formatCompactMoney(quote.turnover) : '—'}</td>
                  <td className="py-2.5 text-right">
                    <button type="button" onClick={() => remove(symbol)} aria-label={`Remove ${symbol}`} className={`text-xs font-medium hover:text-rose-600 ${muted}`}>Remove</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
