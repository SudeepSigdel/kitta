import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChangePill, pillTone } from '../components/market/ChangePill'
import { ModelCaveat } from '../components/market/ModelCaveat'
import { LazyChart } from '../components/chart/LazyChart'
import { Panel } from '../components/market/Panel'
import { SectorHeatmap } from '../components/market/SectorHeatmap'
import { StaleSignals } from '../components/market/StaleSignals'
import { useStocksContext } from '../context/StocksContext'
import { usePolling } from '../hooks/usePolling'
import { useQuotes } from '../hooks/useQuotes'
import { formatConfidence, formatDate, formatMoney, formatPercent, formatPrice } from '../lib/format'
import { fetchOverview, type MarketQuote } from '../lib/marketApi'
import { changeClass, formatCompactMoney, formatCount } from '../lib/marketFormat'
import { loadShares, valueShares } from '../lib/myShares'
import { verdictGroup } from '../lib/verdict'

const linkClass = 'text-sm font-bold text-blue-700 hover:underline dark:text-blue-400'

function Row({ symbol, note, price, change }: { symbol: string; note?: string; price?: number; change?: number | null }) {
  return (
    <li className="border-b border-zinc-100 dark:border-zinc-800">
      <Link to={`/stocks/${symbol}`} className="flex items-center gap-3 py-2.5">
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-zinc-900 dark:text-white">{symbol}</span>
          {note && <span className="block text-xs text-zinc-500 dark:text-zinc-400">{note}</span>}
        </span>
        <span className="font-medium text-zinc-900 dark:text-zinc-100">{formatPrice(price)}</span>
        <ChangePill value={change} />
      </Link>
    </li>
  )
}

function Movers({ title, rows }: { title: string; rows: MarketQuote[] }): ReactNode {
  return (
    <Panel title={title} action={<Link to="/screener" className={linkClass}>Screen all</Link>}>
      <ul>
        {rows.map((q) => (
          <Row key={q.symbol} symbol={q.symbol} price={q.price} change={q.change_pct} />
        ))}
      </ul>
    </Panel>
  )
}

export function HomePage() {
  const snapshot = useQuotes()
  const { data: overview } = usePolling(fetchOverview, [], 60_000)
  const { stocks } = useStocksContext()
  const [shares] = useState(loadShares)

  const quotes = snapshot?.quotes ?? []
  const mine = valueShares(shares, quotes)
  const [previous, latest] = overview?.index.slice(-2) ?? []
  const change = latest && previous ? latest.c - previous.c : null

  const moved = quotes.filter((q) => q.change_pct !== null).sort((a, b) => (b.change_pct as number) - (a.change_pct as number))
  const up = moved.filter((q) => (q.change_pct as number) > 0).length
  const down = moved.filter((q) => (q.change_pct as number) < 0).length
  const ideas = stocks.filter((s) => verdictGroup(s.verdict) === 'buy').slice(0, 4)

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 p-4 sm:p-6">
      <div className="grid items-start gap-10 lg:grid-cols-[3fr_2fr]">
        <section className="min-w-0">
          <h1 className="text-sm text-zinc-500 dark:text-zinc-400">
            NEPSE{overview && `, ${overview.market_open ? 'trading now' : `closed ${formatDate(overview.session_date)}`}`}
          </h1>
          <p className="text-6xl font-extrabold tracking-tighter text-zinc-900 dark:text-white sm:text-7xl">{formatPrice(latest?.c)}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {change !== null && (
              <span className={`rounded-full px-3 py-0.5 text-sm font-bold ${pillTone(change)}`}>
                {change > 0 ? '+' : ''}{change.toFixed(2)} ({formatPercent((change / previous.c) * 100, { signed: true, digits: 2 })})
              </span>
            )}
            {overview && <span className="text-sm text-zinc-500 dark:text-zinc-400">Turnover {formatCompactMoney(overview.totals.turnover)}</span>}
          </p>
          {up + down > 0 && (
            <div className="mt-4 flex gap-1 text-sm font-bold text-white">
              <span className="whitespace-nowrap rounded-md bg-emerald-600 px-2.5 py-1" style={{ flexGrow: up }}>{up} up</span>
              <span className="whitespace-nowrap rounded-md bg-rose-600 px-2.5 py-1 text-right" style={{ flexGrow: down }}>{down} down</span>
            </div>
          )}
        </section>

        <Panel title="Yours" action={<Link to="/my-shares" className={linkClass}>{shares.length ? 'See all' : 'Add shares'}</Link>}>
          {shares.length ? (
            <>
              <p className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">{formatMoney(mine.totals.value)}</p>
              <p className={`text-sm font-bold ${changeClass(mine.totals.today)}`}>{formatMoney(mine.totals.today, { signed: true })} today</p>
              <ul className="mt-2">
                {mine.rows.slice(0, 6).map((r) => (
                  <Row key={r.symbol} symbol={r.symbol} note={`${formatCount(r.qty)} kitta`} price={r.quote?.price} change={r.quote?.change_pct} />
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Import your Meroshare WACC report to see what your shares are worth after fees and tax. It stays on this device.
            </p>
          )}
        </Panel>
      </div>

      <LazyChart />

      <div className="grid gap-10 md:grid-cols-2">
        <Movers title="Rising" rows={moved.slice(0, 6)} />
        <Movers title="Falling" rows={moved.slice(-6).reverse()} />
      </div>

      <SectorHeatmap quotes={quotes} />

      <Panel title="Model picks" action={<Link to="/signals" className={linkClass}>All signals</Link>}>
        <StaleSignals signalDate={stocks[0]?.date} />
        <ModelCaveat />
        {ideas.length ? (
          <ul className="grid gap-x-10 md:grid-cols-2">
            {ideas.map((s) => (
              <li key={s.symbol} className="border-b border-zinc-100 dark:border-zinc-800">
                <Link to={`/stocks/${s.symbol}`} className="flex items-center justify-between py-2.5">
                  <span className="font-bold text-zinc-900 dark:text-white">{s.symbol}</span>
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">model score {formatConfidence(s.confidence)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">No share clears the buy threshold today.</p>
        )}
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
          These signals are only a little better than chance. <Link to="/trust" className="underline underline-offset-2">See how they have done</Link>.
        </p>
      </Panel>
    </div>
  )
}
