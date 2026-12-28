import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertPanel } from '../components/market/AlertPanel'
import { CompanyPanel } from '../components/market/CompanyPanel'
import { HistoryChart } from '../components/market/HistoryChart'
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

export function StockResearchPage() {
  const { symbol = '' } = useParams<{ symbol: string }>()
  const upper = symbol.toUpperCase()

  const { data: companyData, error, refresh } = usePolling(() => fetchCompany(upper), [upper], 60_000)
  const { data: historyData, error: historyError } = usePolling(() => fetchHistory(upper, 730), [upper])
  // The previous symbol's data stays in state until the new one arrives.
  const company = companyData?.symbol === upper ? companyData : null
  const history = historyData?.symbol === upper ? historyData : null

  const bars = history?.bars
  const series = useMemo(
    () => [{ label: upper, color: '#ff5a1f', points: (bars ?? []).map((b) => ({ time: b.t, value: b.c, volume: b.v })) }],
    [upper, bars]
  )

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
  const price = quote?.price ?? bars?.[bars.length - 1]?.c ?? null
  const change = quote?.change != null && !beyondDailyLimit(quote.change_pct) ? quote.change : null

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">{upper}</h1>
          <WatchlistStarButton symbol={upper} />
          {company.fundamentals?.sector && <span className="text-sm text-zinc-600 dark:text-zinc-400">{company.fundamentals.sector}</span>}
          <Link to={`/trade?symbol=${upper}`} className="ml-auto rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-bold text-white dark:bg-white dark:text-zinc-900">
            Paper trade
          </Link>
        </div>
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
          bars && bars.length > 1 ? <HistoryChart series={series} height={300} /> : <p className="text-sm text-zinc-600 dark:text-zinc-400">No price history yet.</p>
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

      <TypicalRange symbol={upper} session={company.session_date} />
      <CompanyPanel company={company} />
      <AlertPanel symbol={upper} />
      <ModelExperiment key={upper} symbol={upper} price={price} />
    </div>
  )
}
