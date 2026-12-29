import { SavedNote } from '../components/market/SavedNote'
import { useSaved } from '../hooks/useSaved'
import { useAfterFirstPrice } from '../lib/firstPrice'
import { useState, type ReactNode } from 'react'
import { Term } from '../components/ui/Term'
import { beyondDailyLimit } from '../lib/limits'
import { Link } from 'react-router-dom'
import { ChangePill, pillTone } from '../components/market/ChangePill'
import { LazyChart } from '../components/chart/LazyChart'
import { Panel } from '../components/market/Panel'
import { SectorHeatmap } from '../components/market/SectorHeatmap'
import { usePolling } from '../hooks/usePolling'
import { useQuotes } from '../hooks/useQuotes'
import { formatDate, formatMoney, formatPercent, formatPrice } from '../lib/format'
import { fetchOverview, type MarketQuote } from '../lib/marketApi'
import { changeClass, formatCompactMoney, formatCount } from '../lib/marketFormat'
import { ComingUp } from '../components/market/ComingUp'
import { useWatchlist } from '../hooks/useWatchlist'
import { useLang } from '../lib/i18n'
import { loadShares, missingPriceNote, valueShares } from '../lib/myShares'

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
  const { t } = useLang()
  return (
    <Panel title={t(title)} action={<Link to="/screener" className={linkClass}>{t('Screen all')}</Link>}>
      <ul>
        {rows.map((q) => (
          <Row key={q.symbol} symbol={q.symbol} price={q.price} change={q.change_pct} />
        ))}
      </ul>
    </Panel>
  )
}

export function HomePage() {
  const { symbols: watched } = useWatchlist()
  const { t } = useLang()
  const snapshot = useQuotes()
  const { data, error } = usePolling(fetchOverview, [], 60_000)
  const { value: overview, saved } = useSaved('overview', data)
  const ready = useAfterFirstPrice()
  const [shares] = useState(loadShares)

  const quotes = snapshot?.quotes ?? []
  const mine = valueShares(shares, quotes)
  const [previous, latest] = overview?.index.slice(-2) ?? []
  const change = latest && previous ? latest.c - previous.c : null

  const moved = quotes.filter((q) => q.change_pct !== null && !beyondDailyLimit(q.change_pct)).sort((a, b) => (b.change_pct as number) - (a.change_pct as number))
  const up = moved.filter((q) => (q.change_pct as number) > 0).length
  const down = moved.filter((q) => (q.change_pct as number) < 0).length

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 p-4 sm:p-6">
      <div className="grid items-start gap-10 lg:grid-cols-[3fr_2fr]">
        <section className="min-w-0">
          <h1 className="text-sm text-zinc-500 dark:text-zinc-400">
            NEPSE{overview && !saved && `, ${overview.market_open ? t('trading now') : `${t('closed')} ${formatDate(overview.session_date)}`}`}
          </h1>
          <p className="text-6xl font-extrabold tracking-tighter text-zinc-900 dark:text-white sm:text-7xl">{formatPrice(latest?.c)}</p>
          {saved && overview && <SavedNote date={overview.session_date} failed={Boolean(error)} />}
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            <Term name="NEPSE" label="What is this number?" />
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {change !== null && (
              <span className={`rounded-full px-3 py-0.5 text-sm font-bold ${pillTone(change)}`}>
                {change > 0 ? '+' : ''}{change.toFixed(2)} ({formatPercent((change / previous.c) * 100, { signed: true, digits: 2 })})
              </span>
            )}
            {overview && <span className="text-sm text-zinc-500 dark:text-zinc-400">{t('Turnover')} {formatCompactMoney(overview.totals.turnover)}</span>}
          </p>
          {up + down > 0 && (
            <div className="mt-4 flex gap-1 text-sm font-bold text-white">
              <span className="whitespace-nowrap rounded-md bg-emerald-600 px-2.5 py-1" style={{ flexGrow: up }}>{up} {t('shares up')}</span>
              <span className="whitespace-nowrap rounded-md bg-rose-600 px-2.5 py-1 text-right" style={{ flexGrow: down }}>{down} {t('down')}</span>
            </div>
          )}
        </section>

        <Panel title={t('Yours')} action={<Link to="/my-shares" className={linkClass}>{t(shares.length ? 'See all' : 'Add shares')}</Link>}>
          {shares.length && !mine.priced ? (
            <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
              {snapshot
                ? `No price for your ${shares.length === 1 ? 'share' : 'shares'} in the latest session.`
                : `Waiting for prices before showing what your ${shares.length === 1 ? 'share is' : 'shares are'} worth.`}
            </p>
          ) : shares.length ? (
            <>
              <p className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">{formatMoney(mine.totals.value)}</p>
              <p className={`text-sm font-bold ${changeClass(mine.totals.today)}`}>{formatMoney(mine.totals.today, { signed: true })} {t('today')}</p>
              {mine.unpriced.length > 0 && (
                <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">{missingPriceNote(mine.unpriced, shares.length)}</p>
              )}
              {mine.adjusted.length > 0 && (
                <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">Today leaves out {mine.adjusted.join(', ')}: the price was adjusted.</p>
              )}
              <ul className="mt-2">
                {mine.rows.slice(0, 6).map((r) => (
                  <Row key={r.symbol} symbol={r.symbol} note={`${formatCount(r.qty)} kitta`} price={r.quote?.price} change={r.quote?.change_pct} />
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Import your Meroshare WACC report to see what your shares are worth. It stays on this device.
            </p>
          )}
        </Panel>
      </div>

      {watched.length > 0 && (
        <Panel title={t('Watching')} action={<Link to="/watchlist" className={linkClass}>{t('See all')}</Link>}>
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {watched.slice(0, 8).map((symbol) => {
              const quote = quotes.find((q) => q.symbol === symbol)
              return <Row key={symbol} symbol={symbol} price={quote?.price} change={quote?.change_pct} />
            })}
          </ul>
        </Panel>
      )}

      {ready && <ComingUp held={[...shares.map((s) => s.symbol), ...watched]} />}

      {ready ? <LazyChart /> : <div className="h-[34rem] sm:h-[40rem]" />}

      <div className="grid gap-10 md:grid-cols-2">
        <Movers title="Rising" rows={moved.slice(0, 6)} />
        <Movers title="Falling" rows={moved.slice(-6).reverse()} />
      </div>

      <SectorHeatmap quotes={quotes} />

      <p className="border-t border-zinc-100 pt-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        Kitta also runs an experimental prediction model. It has not reliably beaten chance.{' '}
        <Link to="/signals" className="font-bold text-blue-700 underline dark:text-blue-400">Look at the experiment</Link>
      </p>
    </div>
  )
}
