import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState } from '../components/ui/ErrorState'
import { Skeleton } from '../components/ui/Skeleton'
import { usePolling } from '../hooks/usePolling'
import { useQuotes } from '../hooks/useQuotes'
import { bsDate } from '../lib/bsDate'
import { fetchDividends, withYield } from '../lib/dividends'
import { formatDate, formatPrice } from '../lib/format'

const muted = 'text-zinc-600 dark:text-zinc-400'
const SORTS = { yieldPct: 'Cash yield', bonus: 'Bonus shares', date: 'Latest book close' } as const

export function DividendsPage() {
  const { data, error, refresh } = usePolling(fetchDividends, [], 60 * 60_000)
  const snapshot = useQuotes()
  const [sort, setSort] = useState<keyof typeof SORTS>('yieldPct')
  const rows = withYield(data ?? [], snapshot?.quotes ?? []).sort((a, b) =>
    sort === 'yieldPct'
      ? b.yieldPct - a.yieldPct
      : sort === 'bonus'
        ? (b.bonus_pct ?? 0) - (a.bonus_pct ?? 0)
        : (b.book_close ?? '').localeCompare(a.book_close ?? '')
  )
  const [all, setAll] = useState(false)

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Dividends</h1>
        <p className={`mt-1 max-w-prose text-sm ${muted}`}>
          Each company’s newest declared dividend. Cash yield is the cash per share against today’s price, before tax.
          A share that has passed its book close no longer carries that dividend, and the next one may differ.
        </p>
      </header>
      {!data && error ? (
        <ErrorState message="Dividends could not be loaded." onRetry={refresh} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : !rows.length ? (
        <p className={`text-sm ${muted}`}>No dividends have been collected yet.</p>
      ) : (
        <>
          <label className={`flex items-center gap-2 text-sm ${muted}`}>
            Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className="rounded-lg bg-zinc-100 px-2 py-1.5 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
              {Object.entries(SORTS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>
          <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Dividend table, scrolls sideways">
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-xs ${muted}`}>
                  <th className="py-2 pr-3 font-medium">Share</th>
                  <th className="py-2 pr-3 text-right font-medium">Cash</th>
                  <th className="py-2 pr-3 text-right font-medium">Bonus</th>
                  <th className="py-2 pr-3 text-right font-medium">Cash yield</th>
                  <th className="hidden py-2 pr-3 text-right font-medium sm:table-cell">Price</th>
                  <th className="hidden py-2 font-medium sm:table-cell">Book close</th>
                </tr>
              </thead>
              <tbody className="text-zinc-900 dark:text-zinc-100">
                {rows.slice(0, all ? undefined : 50).map((d) => (
                  <tr key={d.symbol} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="py-2 pr-3">
                      <Link to={`/stocks/${d.symbol}`} className="font-bold hover:underline">{d.symbol}</Link>
                      <span className={`block text-xs ${muted}`}>{d.fiscal_year}</span>
                    </td>
                    <td className="py-2 pr-3 text-right">{d.cash_pct ? `${d.cash_pct}%` : '—'}</td>
                    <td className="py-2 pr-3 text-right">{d.bonus_pct ? `${d.bonus_pct}%` : '—'}</td>
                    <td className="py-2 pr-3 text-right font-bold">{d.yieldPct ? `${d.yieldPct.toFixed(1)}%` : '—'}</td>
                    <td className="hidden py-2 pr-3 text-right sm:table-cell">{formatPrice(d.price)}</td>
                    <td className="hidden py-2 sm:table-cell">
                      {d.book_close ? formatDate(d.book_close) : '—'}
                      {d.book_close && <span className={`block text-xs ${muted}`}>{bsDate(d.book_close)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!all && rows.length > 50 && (
            <button type="button" onClick={() => setAll(true)} className="text-sm font-bold text-blue-700 dark:text-blue-400">Show all {rows.length}</button>
          )}
          <p className={`text-xs ${muted}`}>Collected nightly from ShareSansar. Check the company’s notice before you act.</p>
        </>
      )}
    </div>
  )
}
