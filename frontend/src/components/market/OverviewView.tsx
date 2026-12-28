import { useMemo, useState } from 'react'
import { beyondDailyLimit } from '../../lib/limits'
import { Link } from 'react-router-dom'
import { usePolling } from '../../hooks/usePolling'
import { useQuotes } from '../../hooks/useQuotes'
import { formatDate, formatPercent, formatPrice } from '../../lib/format'
import { fetchOverview, type MarketQuote } from '../../lib/marketApi'
import { changeClass, formatCompactMoney, formatCount } from '../../lib/marketFormat'
import { ErrorState } from '../ui/ErrorState'
import { Skeleton } from '../ui/Skeleton'
import { HistoryChart } from './HistoryChart'
import { Panel, Segmented, Stat } from './Panel'
import { SectorHeatmap } from './SectorHeatmap'

const RANGES = [
  { value: 22, label: '1M' },
  { value: 66, label: '3M' },
  { value: 132, label: '6M' },
  { value: 400, label: '1Y' },
]

function MoverList({ title, rows, metric }: { title: string; rows: MarketQuote[]; metric: (q: MarketQuote) => string }) {
  return (
    <Panel title={title}>
      <ul className="-mx-1">
        {rows.map((q) => (
          <li key={q.symbol}>
            <Link to={`/stocks/${q.symbol}`} className="flex items-center justify-between gap-2 rounded px-1 py-1.5 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">{q.symbol}</span>
              <span className="text-zinc-500 dark:text-zinc-400">{formatPrice(q.price)}</span>
              <span className={`w-20 text-right font-medium ${changeClass(q.change_pct)}`}>{metric(q)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function OverviewView() {
  const { data, error, refresh } = usePolling(fetchOverview, [], 60_000)
  const snapshot = useQuotes()
  const [sessions, setSessions] = useState(132)

  const series = useMemo(
    () => [{
      label: 'NEPSE',
      color: '#ff5a1f',
      points: (data?.index ?? []).slice(-sessions).map((b) => ({ time: b.t, value: b.c })),
    }],
    [data?.index, sessions]
  )

  const movers = useMemo(() => {
    const quotes = (snapshot?.quotes ?? []).filter((q) => q.change_pct !== null && !beyondDailyLimit(q.change_pct))
    const by = (score: (q: MarketQuote) => number) => [...quotes].sort((a, b) => score(b) - score(a)).slice(0, 8)
    return {
      gainers: by((q) => q.change_pct ?? 0),
      losers: by((q) => -(q.change_pct ?? 0)),
      turnover: by((q) => q.turnover ?? 0),
      volume: by((q) => q.volume ?? 0),
    }
  }, [snapshot])

  if (!data) {
    return error ? <ErrorState message={error} onRetry={refresh} /> : <Skeleton className="h-96 w-full" />
  }

  const [previous, latest] = data.index.slice(-2)
  const change = latest && previous ? latest.c - previous.c : null
  const changePct = latest && previous ? (latest.c / previous.c - 1) * 100 : null
  const { advancers, decliners, unchanged } = data.breadth
  const moved = advancers + decliners + unchanged || 1
  const topSector = data.sectors[0]?.turnover || 1

  return (
    <div className="space-y-4">
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        {data.market_open ? 'Market open' : 'Market closed'} · session of {formatDate(data.session_date)}
        {data.source === 'nepse' ? ' · from NEPSE' : ' · from Merolagani (backup)'}
        {data.stale && ' · the source is not responding, showing the last saved values'}
      </p>

      <Panel
        title="NEPSE index"
        action={<Segmented options={RANGES} value={sessions} onChange={setSessions} />}
      >
        <div className="mb-3 flex items-baseline gap-3">
          <span className="text-3xl font-semibold text-zinc-900 dark:text-zinc-50">{formatPrice(latest?.c)}</span>
          <span className={`text-sm font-medium ${changeClass(change)}`}>
            {change !== null && `${change > 0 ? '+' : ''}${change.toFixed(2)}`} ({formatPercent(changePct, { signed: true, digits: 2 })})
          </span>
        </div>
        <HistoryChart series={series} />
      </Panel>

      <Panel>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Turnover" value={formatCompactMoney(data.totals.turnover)} />
          <Stat label="Shares traded" value={formatCount(data.totals.volume)} note={`${formatCount(data.totals.transactions)} transactions`} />
          <Stat label="Market cap" value={formatCompactMoney(data.totals.market_cap)} note={`Float ${formatCompactMoney(data.totals.float_market_cap)}`} />
          <Stat label="Securities traded" value={formatCount(data.totals.securities_traded)} />
        </div>
        <div className="mt-4">
          <div className="flex h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden>
            <div className="bg-emerald-500" style={{ width: `${(advancers / moved) * 100}%` }} />
            <div className="bg-zinc-400" style={{ width: `${(unchanged / moved) * 100}%` }} />
            <div className="bg-rose-500" style={{ width: `${(decliners / moved) * 100}%` }} />
          </div>
          <p className="mt-1.5 flex justify-between text-xs">
            <span className="text-emerald-600 dark:text-emerald-400">{advancers} up</span>
            <span className="text-zinc-500 dark:text-zinc-400">{unchanged} unchanged</span>
            <span className="text-rose-600 dark:text-rose-400">{decliners} down</span>
          </p>
        </div>
      </Panel>

      <SectorHeatmap quotes={snapshot?.quotes ?? []} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MoverList title="Top gainers" rows={movers.gainers} metric={(q) => formatPercent(q.change_pct, { signed: true, digits: 2 })} />
        <MoverList title="Top losers" rows={movers.losers} metric={(q) => formatPercent(q.change_pct, { signed: true, digits: 2 })} />
        <MoverList title="Highest turnover" rows={movers.turnover} metric={(q) => formatCompactMoney(q.turnover).replace('Rs ', '')} />
        <MoverList title="Highest volume" rows={movers.volume} metric={(q) => formatCount(q.volume)} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {data.sub_indices.length > 0 && (
          <Panel title="Sub-indices" caption="Change today">
            <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
              {data.sub_indices.map((s) => (
                <li key={s.index} className="flex justify-between gap-2 text-xs">
                  <span className="truncate text-zinc-700 dark:text-zinc-300">{s.index}</span>
                  <span className={`shrink-0 font-medium ${changeClass(s.change_pct)}`}>
                    {formatPercent(s.change_pct, { signed: true, digits: 2 })}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        <Panel title="Sector turnover" caption="Where the money traded">
          <ul className="space-y-2">
            {data.sectors.map((s) => (
              <li key={s.sector} className="text-xs">
                <div className="flex justify-between gap-2">
                  <span className="truncate text-zinc-700 dark:text-zinc-300">{s.sector}</span>
                  <span className="shrink-0 text-zinc-500 dark:text-zinc-400">{formatCompactMoney(s.turnover)}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div className="h-full rounded-full bg-blue-500" style={{ width: `${((s.turnover ?? 0) / topSector) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Most active brokers" caption="Value bought and sold this session">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="pb-1 font-medium">Broker</th>
                  <th className="pb-1 text-right font-medium">Bought</th>
                  <th className="pb-1 text-right font-medium">Sold</th>
                </tr>
              </thead>
              <tbody>
                {data.brokers.map((b) => (
                  <tr key={b.broker} className="border-t border-zinc-100 dark:border-zinc-800/60">
                    <td className="py-1.5 pr-2 text-zinc-700 dark:text-zinc-300">
                      <span className="font-medium">{b.broker}</span>{' '}
                      <span className="text-zinc-500 dark:text-zinc-400">{b.name}</span>
                    </td>
                    <td className="whitespace-nowrap py-1.5 text-right text-emerald-600 dark:text-emerald-400">{formatCompactMoney(b.bought)}</td>
                    <td className="whitespace-nowrap py-1.5 pl-3 text-right text-rose-600 dark:text-rose-400">{formatCompactMoney(b.sold)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  )
}
