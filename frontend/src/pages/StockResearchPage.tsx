import { Link } from 'react-router-dom'
import { AlertPanel } from '../components/market/AlertPanel'
import { ModelCaveat } from '../components/market/ModelCaveat'
import { useMemo } from 'react'
import { CompanyPanel } from '../components/market/CompanyPanel'
import { MarketOnlyStock } from '../components/market/MarketOnlyStock'
import { StaleSignals } from '../components/market/StaleSignals'
import { useParams } from 'react-router-dom'
import { ModelContextPanel } from '../components/stock/ModelContextPanel'
import { PositionHelper } from '../components/stock/PositionHelper'
import { SignalHistoryPanel } from '../components/stock/SignalHistoryPanel'
import { SignalSummaryPanel } from '../components/stock/SignalSummaryPanel'
import { StockChart } from '../components/stock/StockChart'
import { StockHeader } from '../components/stock/StockHeader'
import { ErrorState } from '../components/ui/ErrorState'
import { Skeleton } from '../components/ui/Skeleton'
import { trendFromDelta } from '../components/ui/TrendIndicator'
import { useStocksContext } from '../context/StocksContext'
import { useConfidenceBaseline } from '../hooks/useConfidenceBaseline'
import { usePolling } from '../hooks/usePolling'
import { useSignal } from '../hooks/useSignal'
import { useStockChartHistory } from '../hooks/useStockChartHistory'
import { formatRelativeTime } from '../lib/format'
import { fetchCompany, fetchHistory } from '../lib/marketApi'

export function StockResearchPage() {
  const { symbol = '' } = useParams<{ symbol: string }>()
  const upperSymbol = symbol.toUpperCase()
  const { family, stocks } = useStocksContext()
  const baseline = useConfidenceBaseline(stocks)
  const sector = useMemo(() => stocks.find((s) => s.symbol === upperSymbol)?.sector, [stocks, upperSymbol])

  const {
    detail,
    loading: detailLoading,
    loadingMore: detailLoadingMore,
    hasMore: detailHasMore,
    error: detailError,
    loadMore: loadMoreDetail,
    refresh: refreshDetail,
  } = useStockChartHistory(upperSymbol)
  const { signal, error: signalError, lastUpdated, refresh: refreshSignal } = useSignal(upperSymbol, family)

  const { data: companyData } = usePolling(() => fetchCompany(upperSymbol), [upperSymbol], 60_000)
  // The previous symbol's company stays in state until the new one arrives.
  const company = companyData?.symbol === upperSymbol ? companyData : null
  const failed = Boolean(signalError || detailError)
  const { data: history } = usePolling(
    () => (failed ? fetchHistory(upperSymbol, 730) : Promise.resolve(null)),
    [upperSymbol, failed]
  )

  const trend = useMemo(() => {
    const delta = baseline[upperSymbol] !== undefined && signal ? signal.buy_confidence - baseline[upperSymbol] : null
    return trendFromDelta(delta)
  }, [baseline, upperSymbol, signal])

  if (failed && company && history?.symbol === upperSymbol) {
    return (
      <>
        <MarketOnlyStock company={company} bars={history.bars} />
        <div className="mx-auto max-w-5xl px-4 pb-6 sm:px-6"><AlertPanel symbol={upperSymbol} /></div>
      </>
    )
  }

  if (signalError || detailError) {
    return (
      <div className="mx-auto max-w-5xl p-4 sm:p-6">
        <ErrorState
          message={signalError ?? detailError ?? 'Failed to load stock data'}
          onRetry={() => {
            refreshDetail()
            refreshSignal()
          }}
        />
      </div>
    )
  }

  if (!signal || !detail) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  // The header shows today's price; the signal below keeps the date it was computed on.
  const price = company?.quote?.price ?? signal.close

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <StockHeader symbol={upperSymbol} close={price} verdict={signal.verdict} trend={trend} sector={sector} />
      <Link to={`/chart/${upperSymbol}`} className="inline-block text-sm font-bold text-blue-700 dark:text-blue-400">
        Open full chart and drawing tools
      </Link>

      <p className="-mt-3 text-xs text-zinc-500 dark:text-zinc-400">
        Signal last checked {formatRelativeTime(lastUpdated)} · data as of {signal.date}
      </p>

      <StaleSignals signalDate={signal.date} />

      <SignalSummaryPanel signal={signal} />

      <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <p className="mb-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">Price &amp; indicators</p>
        <StockChart
          key={upperSymbol}
          detail={detail}
          loadingMore={detailLoadingMore}
          hasMore={detailHasMore}
          onLoadMore={loadMoreDetail}
        />
      </div>

      <AlertPanel symbol={upperSymbol} />

      {company && <CompanyPanel company={company} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SignalHistoryPanel symbol={upperSymbol} confidence={signal.buy_confidence} verdict={signal.verdict} date={signal.date} />
        <ModelContextPanel signal={signal} />
      </div>

      <PositionHelper symbol={upperSymbol} currentPrice={price} currentBuyConfidence={signal.buy_confidence} />
        <ModelCaveat />

      {detailLoading && <p className="text-xs text-zinc-500 dark:text-zinc-400">Refreshing chart data…</p>}
    </div>
  )
}
