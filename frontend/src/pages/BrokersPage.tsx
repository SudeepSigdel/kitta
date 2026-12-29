import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState } from '../components/ui/ErrorState'
import { Skeleton } from '../components/ui/Skeleton'
import { usePolling } from '../hooks/usePolling'
import { fetchAccumulation } from '../lib/events'
import { formatDate } from '../lib/format'
import { formatCount } from '../lib/marketFormat'

const muted = 'text-zinc-600 dark:text-zinc-400'
const VIEWS = { bought: 'Being bought up', sold: 'Being sold off' } as const

export function BrokersPage() {
  const { data, error, refresh } = usePolling(fetchAccumulation, [], 60 * 60_000)
  const [view, setView] = useState<keyof typeof VIEWS>('bought')
  const rows = data?.[view] ?? []

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Broker accumulation</h1>
        <p className={`mt-1 max-w-prose text-sm ${muted}`}>
          Where a few brokers ended up with a large part of the trading. A broker acts for many clients, so this is not
          proof that one investor is buying, and it says nothing about where the price goes next. Shares that traded fewer than 100 times, and mutual funds, are left out.
        </p>
      </header>
      {!data && error ? (
        <ErrorState message="The broker figures could not be loaded." onRetry={refresh} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : !data.sessions.length ? (
        <p className={`text-sm ${muted}`}>No trade sheets have been collected yet.</p>
      ) : (
        <>
          <div className="flex gap-2" role="group" aria-label="Direction">
            {(Object.keys(VIEWS) as Array<keyof typeof VIEWS>).map((key) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}
                className={`rounded-lg border px-3 py-1.5 text-sm font-bold ${view === key ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900' : 'border-zinc-300 text-zinc-800 dark:border-zinc-600 dark:text-zinc-100'}`}>
                {VIEWS[key]}
              </button>
            ))}
          </div>
          <p className={`text-xs ${muted}`}>
            {data.sessions.length} session{data.sessions.length > 1 ? 's' : ''} from {formatDate(data.sessions[0])} to{' '}
            {formatDate(data.sessions[data.sessions.length - 1])}. Up to 10 are counted.
          </p>
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Broker table, scrolls sideways">
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-xs ${muted}`}>
                  <th className="py-2 pr-3 font-medium">Share</th>
                  <th className="py-2 pr-3 text-right font-medium">Top 3 brokers {view === 'bought' ? 'kept' : 'shed'}</th>
                  <th className="py-2 pr-3 text-right font-medium">Biggest broker</th>
                  <th className="hidden py-2 text-right font-medium sm:table-cell">Shares traded</th>
                </tr>
              </thead>
              <tbody className="text-zinc-900 dark:text-zinc-100">
                {rows.map((row) => {
                  const lead = (view === 'bought' ? row.buyers : row.sellers)[0]
                  return (
                    <tr key={row.symbol} className="border-t border-zinc-100 dark:border-zinc-800">
                      <td className="py-2 pr-3"><Link to={`/stocks/${row.symbol}`} className="font-bold hover:underline">{row.symbol}</Link></td>
                      <td className="py-2 pr-3 text-right font-bold">{Math.round((view === 'bought' ? row.bought_by_three : row.sold_by_three) * 100)}%</td>
                      <td className="py-2 pr-3 text-right">{lead ? `#${lead.broker} (${formatCount(lead.quantity)})` : '—'}</td>
                      <td className="hidden py-2 text-right sm:table-cell">{formatCount(row.quantity)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
