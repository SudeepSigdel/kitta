import { X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { HistoryChart } from '../components/market/HistoryChart'
import { Panel, Segmented } from '../components/market/Panel'
import { EmptyState } from '../components/ui/EmptyState'
import { useQuotes } from '../hooks/useQuotes'
import { formatPercent, formatPrice } from '../lib/format'
import { fetchCompany, fetchHistory, type Bar, type Company } from '../lib/marketApi'
import { changeClass, formatCompactMoney } from '../lib/marketFormat'

const COLORS = ['#ff5a1f', '#6366f1', '#10b981', '#f43f5e']
const RANGES = [
  { value: 30, label: '1M' },
  { value: 182, label: '6M' },
  { value: 365, label: '1Y' },
  { value: 1095, label: '3Y' },
]

const fixed = (v: number | null | undefined, digits = 2) => (v === null || v === undefined ? '—' : v.toFixed(digits))

export function ComparePage() {
  const [params, setParams] = useSearchParams()
  const [days, setDays] = useState(365)
  const [entry, setEntry] = useState('')
  const [histories, setHistories] = useState<Record<string, Bar[]>>({})
  const [companies, setCompanies] = useState<Record<string, Company>>({})
  const snapshot = useQuotes()

  const symbols = useMemo(
    () => (params.get('s') ?? 'NEPSE').split(',').filter(Boolean).slice(0, COLORS.length),
    [params]
  )

  useEffect(() => {
    let cancelled = false
    for (const symbol of symbols) {
      fetchHistory(symbol, days)
        .then((r) => !cancelled && setHistories((h) => ({ ...h, [`${symbol}:${days}`]: r.bars })))
        .catch(() => {})
      if (symbol !== 'NEPSE') {
        fetchCompany(symbol)
          .then((c) => !cancelled && setCompanies((all) => ({ ...all, [symbol]: c })))
          .catch(() => {})
      }
    }
    return () => { cancelled = true }
  }, [symbols, days])

  const series = useMemo(() => {
    const loaded = symbols.map((symbol, i) => ({ symbol, color: COLORS[i], bars: histories[`${symbol}:${days}`] ?? [] }))
    // Rebase everyone from the latest first-available date, so the race starts level.
    const start = loaded.reduce((latest, s) => (s.bars[0] && s.bars[0].t > latest ? s.bars[0].t : latest), '')
    return loaded.flatMap(({ symbol, color, bars }) => {
      const window = bars.filter((b) => b.t >= start)
      if (!window.length) return []
      return [{ label: symbol, color, points: window.map((b) => ({ time: b.t, value: (b.c / window[0].c - 1) * 100 })) }]
    })
  }, [symbols, histories, days])

  const update = (next: string[]) => setParams(next.length ? { s: next.join(',') } : {}, { replace: true })

  const add = (event: React.FormEvent) => {
    event.preventDefault()
    const symbol = entry.trim().toUpperCase()
    const known = symbol === 'NEPSE' || snapshot?.quotes.some((q) => q.symbol === symbol)
    if (known && !symbols.includes(symbol) && symbols.length < COLORS.length) {
      update([...symbols, symbol])
      setEntry('')
    }
  }

  const stocks = symbols.filter((s) => s !== 'NEPSE' && companies[s])
  const rows: Array<[string, (c: Company) => string]> = [
    ['Price', (c) => formatPrice(c.quote?.price)],
    ['Sector', (c) => c.fundamentals?.sector ?? '—'],
    ['Market cap', (c) => formatCompactMoney(c.quote && c.fundamentals?.shares_outstanding ? c.quote.price * c.fundamentals.shares_outstanding : null)],
    ['EPS', (c) => fixed(c.fundamentals?.eps)],
    ['P/E', (c) => fixed(c.quote && c.fundamentals?.eps && c.fundamentals.eps > 0 ? c.quote.price / c.fundamentals.eps : null, 1)],
    ['Book value', (c) => fixed(c.fundamentals?.book_value)],
    ['P/BV', (c) => fixed(c.quote && c.fundamentals?.book_value ? c.quote.price / c.fundamentals.book_value : null)],
    ['Dividend %', (c) => fixed(c.fundamentals?.dividend_pct)],
    ['52-week high', (c) => formatPrice(c.fundamentals?.week52_high)],
    ['52-week low', (c) => formatPrice(c.fundamentals?.week52_low)],
  ]

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Compare</h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
          Up to four securities, or the NEPSE index, rebased to the same starting day.
        </p>
      </div>

      <Panel>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {symbols.map((symbol, i) => {
            const points = series.find((s) => s.label === symbol)?.points
            const total = points?.[points.length - 1]?.value
            return (
              <span key={symbol} className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-2 py-1 text-xs dark:border-zinc-800">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[i] }} />
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{symbol}</span>
                <span className={changeClass(total)}>{formatPercent(total, { signed: true })}</span>
                <button type="button" aria-label={`Remove ${symbol}`} onClick={() => update(symbols.filter((s) => s !== symbol))} className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )
          })}
          {symbols.length < COLORS.length && (
            <form onSubmit={add}>
              <input
                list="compare-symbols"
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                placeholder="Add symbol, press Enter"
                aria-label="Add symbol"
                className="w-44 rounded-lg border border-transparent bg-zinc-100 px-2 py-1 text-xs text-zinc-900 outline-none focus:border-blue-400 dark:bg-zinc-800 dark:text-zinc-100"
              />
              <datalist id="compare-symbols">
                <option value="NEPSE" />
                {snapshot?.quotes.map((q) => <option key={q.symbol} value={q.symbol} />)}
              </datalist>
            </form>
          )}
          <div className="ml-auto">
            <Segmented options={RANGES} value={days} onChange={setDays} />
          </div>
        </div>
        {series.length ? <HistoryChart series={series} height={340} percent /> : (
          <EmptyState title="Nothing to draw yet" description="Add a symbol to start comparing." />
        )}
      </Panel>

      {stocks.length > 0 && (
        <Panel title="Side by side">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-zinc-800 dark:text-zinc-200">
                  <th />
                  {stocks.map((s) => <th key={s} className="pb-2 text-right font-semibold">{s}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, value]) => (
                  <tr key={label} className="border-t border-zinc-100 dark:border-zinc-800/60">
                    <th scope="row" className="py-1.5 text-left font-normal text-zinc-500 dark:text-zinc-400">{label}</th>
                    {stocks.map((s) => <td key={s} className="py-1.5 pl-3 text-right text-zinc-700 dark:text-zinc-300">{value(companies[s])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  )
}
