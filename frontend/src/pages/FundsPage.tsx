import { Link } from 'react-router-dom'
import { ErrorState } from '../components/ui/ErrorState'
import { Skeleton } from '../components/ui/Skeleton'
import { usePolling } from '../hooks/usePolling'
import { useQuotes } from '../hooks/useQuotes'
import { isOld } from '../lib/events'
import { formatDate } from '../lib/format'
import { fetchFunds, fundRows } from '../lib/funds'

const muted = 'text-zinc-600 dark:text-zinc-400'

export function FundsPage() {
  const { data, error, refresh } = usePolling(fetchFunds, [], 60 * 60_000)
  const snapshot = useQuotes()
  const rows = fundRows(data?.funds ?? [], snapshot?.quotes ?? [])

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Mutual funds</h1>
        <p className={`mt-1 max-w-prose text-sm ${muted}`}>
          NAV is what one unit’s holdings are worth. Below zero means the market sells a unit for less than that. A
          discount can last for years, so it is not by itself a reason to buy.
        </p>
      </header>
      {!data && error ? (
        <ErrorState message="The fund values could not be loaded." onRetry={refresh} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : !rows.length ? (
        <p className={`text-sm ${muted}`}>No fund values have been collected yet.</p>
      ) : (
        <>
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Fund table, scrolls sideways">
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-xs ${muted}`}>
                  <th className="py-2 pr-3 font-medium">Fund</th>
                  <th className="py-2 pr-3 text-right font-medium">Price</th>
                  <th className="py-2 pr-3 text-right font-medium">NAV</th>
                  <th className="py-2 pr-3 text-right font-medium">Price vs NAV</th>
                  <th className="hidden py-2 font-medium sm:table-cell">NAV as of</th>
                </tr>
              </thead>
              <tbody className="text-zinc-900 dark:text-zinc-100">
                {rows.map((f) => (
                  <tr key={f.symbol} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="py-2 pr-3">
                      <Link to={`/stocks/${f.symbol}`} className="font-bold hover:underline">{f.symbol}</Link>
                      <span className={`hidden text-xs sm:block ${muted}`}>{f.name}</span>
                      <span className={`block text-xs sm:hidden ${muted}`}>NAV {f.asOf ? formatDate(f.asOf) : f.period}</span>
                    </td>
                    <td className="py-2 pr-3 text-right">{f.price == null ? '—' : f.price.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right">{f.nav.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right font-bold">{f.gap === null ? '—' : `${f.gap > 0 ? '+' : ''}${f.gap.toFixed(1)}%`}</td>
                    <td className={`hidden py-2 sm:table-cell ${muted}`}>{f.asOf ? formatDate(f.asOf) : f.period}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={`text-xs ${isOld(data.checked ?? undefined) ? 'font-medium text-amber-800 dark:text-amber-300' : muted}`}>
            {isOld(data.checked ?? undefined) ? 'May be out of date. ' : ''}
            {data.checked && `Checked ${formatDate(data.checked)}.`} NAV from ShareSansar; funds publish it weekly or monthly.
          </p>
        </>
      )}
    </div>
  )
}
