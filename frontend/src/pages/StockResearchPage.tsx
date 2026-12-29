import { SavedNote } from '../components/market/SavedNote'
import { useSaved } from '../hooks/useSaved'
import { useNames } from '../hooks/useNames'
import { useAfterFirstPrice } from '../lib/firstPrice'
import { lazy, Suspense, useMemo } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { AlertPanel } from '../components/market/AlertPanel'
import { ShareButton } from '../components/market/ShareButton'
import { CompanyNews } from '../components/market/CompanyNews'
import { CompanyPanel } from '../components/market/CompanyPanel'
import { Levels } from '../components/market/Levels'
import { Panel, Stat } from '../components/market/Panel'
import { TypicalRange } from '../components/market/TypicalRange'
import { ModelExperiment } from '../components/stock/ModelExperiment'
import { ErrorState } from '../components/ui/ErrorState'
import { Skeleton } from '../components/ui/Skeleton'
import { WatchlistStarButton } from '../components/ui/WatchlistStarButton'
import { usePolling } from '../hooks/usePolling'
import { formatDate, formatPrice } from '../lib/format'
import { formatDayChange, beyondDailyLimit } from '../lib/limits'
import { fetchCompany, fetchHistory } from '../lib/marketApi'
import { changeClass, formatCompactMoney, formatCount } from '../lib/marketFormat'

// The chart library is large: it follows the price instead of holding it back.
const HistoryChart = lazy(() => import('../components/market/HistoryChart').then((m) => ({ default: m.HistoryChart })))

export function StockResearchPage() {
  const { symbol = '' } = useParams<{ symbol: string }>()
  const upper = symbol.toUpperCase()

  const { data: companyData, error, refresh } = usePolling(() => fetchCompany(upper), [upper], 60_000)
  const ready = useAfterFirstPrice()
  const names = useNames(ready)
  const { data: historyData, error: historyError } = usePolling(
    () => (ready ? fetchHistory(upper, 730) : new Promise<never>(() => {})),
    [upper, ready]
  )
  // The previous symbol's data stays in state until the new one arrives.
  const { value: company, saved } = useSaved(`company:${upper}`, companyData?.symbol === upper ? companyData : null)
  const history = historyData?.symbol === upper ? historyData : null

  const bars = history?.bars
  const series = useMemo(
    () => [{ label: upper, color: '#ff5a1f', points: (bars ?? []).map((b) => ({ time: b.t, value: b.c, volume: b.v })) }],
    [upper, bars]
  )

  // The index has a chart and no company behind it.
  if (upper === 'NEPSE') return <Navigate to="/chart/NEPSE" replace />

  if (!company && error?.includes('404')) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 p-4 sm:p-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">No stock called {upper}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Check the short code with the search box above, or <Link to="/screener" className="font-bold underline underline-offset-2">browse all shares</Link>.</p>
      </div>
    )
  }

  if (!company) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
        {error ? (
          <ErrorState message={`Could not load ${upper}. ${error}`} onRetry={refresh} />
        ) : (
          <>
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-64 w-full" />
          </>
        )}
      </div>
    )
  }

  const quote = company.quote
  const companyName = names[upper]
  const price = quote?.price ?? bars?.[bars.length - 1]?.c ?? null
  const change = quote?.change != null && !beyondDailyLimit(quote.change_pct) ? quote.change : null

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        {saved && company.session_date && <SavedNote date={company.session_date} failed={Boolean(error)} />}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">{upper}</h1>
          <WatchlistStarButton symbol={upper} />
          <ShareButton title={`${upper} on Kitta`} path={`/stocks/${upper}`} />
          {company.fundamentals?.sector && <span className="text-sm text-zinc-600 dark:text-zinc-400">{company.fundamentals.sector}</span>}
          <Link to={`/trade?symbol=${upper}`} className="ml-auto rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-bold text-white dark:bg-white dark:text-zinc-900">
            Paper trade
          </Link>
        </div>
        {companyName && <p className="text-sm text-zinc-600 dark:text-zinc-400">{companyName}</p>}
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-4xl font-bold text-zinc-900 dark:text-zinc-50">
            <span className="mr-1 text-lg font-medium">Rs</span>
            {formatPrice(price)}
          </span>
          {quote && (
            <span className={`text-lg font-bold ${change === null ? 'text-zinc-600 dark:text-zinc-400' : changeClass(quote.change_pct)}`}>
              {change !== null && `${change > 0 ? '+' : ''}${formatPrice(change)} `}({formatDayChange(quote.change_pct, 2)})
            </span>
          )}
        </p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {quote && company.session_date
            ? `As of ${formatDate(company.session_date)}`
            : bars?.length
              ? `Did not trade in the latest session. Last price ${formatDate(bars[bars.length - 1].t)}.`
              : 'Did not trade in the latest session.'}
        </p>
      </header>

      <Panel
        title="Price history"
        action={<Link to={`/chart/${upper}`} className="text-sm font-bold text-blue-700 dark:text-blue-400">Full chart, indicators and drawing</Link>}
      >
        {history ? (
          bars && bars.length > 1 ? <Suspense fallback={<Skeleton className="h-[300px] w-full" />}><HistoryChart series={series} height={300} /></Suspense> : <p className="text-sm text-zinc-600 dark:text-zinc-400">No price history yet.</p>
        ) : historyError ? (
          <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">The price history could not be loaded.</p>
        ) : (
          <Skeleton className="h-[300px] w-full" />
        )}
      </Panel>

      {quote && (
        <Panel>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Open" value={formatPrice(quote.open)} />
            <Stat label="High / low" value={`${formatPrice(quote.high)} / ${formatPrice(quote.low)}`} />
            <Stat label="Volume" value={formatCount(quote.volume)} />
            <Stat label="Turnover" value={formatCompactMoney(quote.turnover)} />
          </div>
        </Panel>
      )}

      {bars && bars.length > 0 && <Levels bar={bars[bars.length - 1]} />}
      {ready && <TypicalRange symbol={upper} session={company.session_date} />}
      <CompanyPanel company={company} />
      {ready && <CompanyNews key={`news-${upper}`} symbol={upper} />}
      <AlertPanel symbol={upper} />
      <ModelExperiment key={upper} symbol={upper} price={price} />
    </div>
  )
}
