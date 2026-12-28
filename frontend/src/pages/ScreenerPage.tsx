import { ArrowDown, ArrowUp, Download } from 'lucide-react'
import { Glossary } from '../components/ui/Glossary'
import { formatDayChange } from '../lib/limits'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Panel } from '../components/market/Panel'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { Skeleton } from '../components/ui/Skeleton'
import { usePolling } from '../hooks/usePolling'
import { formatDate, formatPercent, formatPrice } from '../lib/format'
import { fetchScreener, type ScreenerRow } from '../lib/marketApi'
import { changeClass, formatCompactMoney, formatCount } from '../lib/marketFormat'

type Key = keyof ScreenerRow

const pct = (v: number | null | undefined) => formatPercent(v, { signed: true })
const num = (digits: number) => (v: number | null | undefined) => (v === null || v === undefined ? '—' : v.toFixed(digits))

const COLUMNS: Array<{ key: Key; label: string; format: (v: any) => string; colored?: boolean }> = [
  { key: 'price', label: 'Price', format: formatPrice },
  { key: 'change_pct', label: 'Today', format: formatDayChange, colored: true },
  { key: 'turnover', label: 'Turnover', format: formatCompactMoney },
  { key: 'return_1w', label: '1W', format: pct, colored: true },
  { key: 'return_1m', label: '1M', format: pct, colored: true },
  { key: 'return_1y', label: '1Y', format: pct, colored: true },
  { key: 'rsi', label: 'RSI', format: num(0) },
  { key: 'volume_ratio', label: 'Vol ×', format: num(1) },
  { key: 'pe', label: 'P/E', format: num(1) },
  { key: 'pbv', label: 'P/BV', format: num(2) },
  { key: 'eps', label: 'EPS', format: num(2) },
  { key: 'dividend_pct', label: 'Div %', format: num(2) },
  { key: 'market_cap', label: 'Mkt cap', format: formatCompactMoney },
  { key: 'week52_position', label: '52W pos', format: num(0) },
]

interface Filter { key: Key; label: string; min?: number; max?: number }

const PRESETS: Array<{ label: string; hint: string; filters: Filter[] }> = [
  { label: 'Oversold', hint: 'RSI under 35', filters: [{ key: 'rsi', label: 'RSI', max: 35 }] },
  { label: 'Near 52-week high', hint: 'Top 10% of range', filters: [{ key: 'week52_position', label: '52W position', min: 90 }] },
  { label: 'Near 52-week low', hint: 'Bottom 10% of range', filters: [{ key: 'week52_position', label: '52W position', max: 10 }] },
  { label: 'Volume spike', hint: '2× its own average', filters: [{ key: 'volume_ratio', label: 'Volume ×', min: 2 }] },
  { label: 'Low P/E', hint: 'Profitable, P/E under 15', filters: [{ key: 'pe', label: 'P/E', min: 0, max: 15 }] },
  { label: 'Below book', hint: 'P/BV under 1', filters: [{ key: 'pbv', label: 'P/BV', max: 1 }] },
  { label: 'Dividend payers', hint: '10% or more', filters: [{ key: 'dividend_pct', label: 'Dividend %', min: 10 }] },
  { label: 'Uptrend', hint: 'Above the 200-day average', filters: [{ key: 'vs_sma200', label: 'vs 200-day', min: 0 }] },
]

const CUSTOM: Array<{ key: Key; label: string }> = [
  { key: 'price', label: 'Price' },
  { key: 'pe', label: 'P/E' },
  { key: 'pbv', label: 'P/BV' },
  { key: 'rsi', label: 'RSI' },
  { key: 'dividend_pct', label: 'Dividend %' },
  { key: 'return_1m', label: '1M return %' },
]

const passes = (row: ScreenerRow, filter: Filter) => {
  const value = row[filter.key]
  if (typeof value !== 'number') return false
  return (filter.min === undefined || value >= filter.min) && (filter.max === undefined || value <= filter.max)
}

function downloadCsv(rows: ScreenerRow[]) {
  const header = ['symbol', 'sector', ...COLUMNS.map((c) => c.key)]
  const lines = rows.map((r) => header.map((k) => `"${r[k as Key] ?? ''}"`).join(','))
  const url = URL.createObjectURL(new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'nepse-screener.csv'
  link.click()
  URL.revokeObjectURL(url)
}

const inputClass =
  'w-full rounded-lg border border-transparent bg-zinc-100 px-2 py-1 text-xs text-zinc-900 outline-none focus:border-blue-400 dark:bg-zinc-800 dark:text-zinc-100'

export function ScreenerPage() {
  const { data, error, refresh } = usePolling(fetchScreener, [], 60_000)
  const [preset, setPreset] = useState<string | null>(null)
  const [sector, setSector] = useState('')
  const [query, setQuery] = useState('')
  const [ranges, setRanges] = useState<Partial<Record<Key, { min: string; max: string }>>>({})
  const [sort, setSort] = useState<{ key: Key; desc: boolean }>({ key: 'turnover', desc: true })

  const sectors = useMemo(
    () => [...new Set((data?.rows ?? []).map((r) => r.sector).filter(Boolean) as string[])].sort(),
    [data]
  )

  const rows = useMemo(() => {
    const custom: Filter[] = CUSTOM.flatMap(({ key, label }) => {
      const range = ranges[key]
      if (!range?.min && !range?.max) return []
      return [{ key, label, min: range.min ? Number(range.min) : undefined, max: range.max ? Number(range.max) : undefined }]
    })
    const active = [...(PRESETS.find((p) => p.label === preset)?.filters ?? []), ...custom]
    const needle = query.trim().toUpperCase()
    const filtered = (data?.rows ?? []).filter(
      (r) => (!sector || r.sector === sector) && (!needle || r.symbol.includes(needle)) && active.every((f) => passes(r, f))
    )
    // Missing values always sort last.
    return filtered.sort((a, b) => {
      const x = a[sort.key]
      const y = b[sort.key]
      if (x === y) return 0
      if (x === null || x === undefined) return 1
      if (y === null || y === undefined) return -1
      return (x < y ? -1 : 1) * (sort.desc ? -1 : 1)
    })
  }, [data, preset, sector, query, ranges, sort])

  const sortBy = (key: Key) => setSort((s) => ({ key, desc: s.key === key ? !s.desc : true }))

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Screener</h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
          Filter every traded security by price action and fundamentals.
          {data && ` Prices from ${formatDate(data.session_date)}.`}
        </p>
      </div>

      <Panel>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={preset === p.label}
              onClick={() => setPreset(preset === p.label ? null : p.label)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                preset === p.label
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                  : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800/60'
              }`}
            >
              {p.label}
              <span className="block text-[11px] font-normal text-zinc-600 dark:text-zinc-400">{p.hint}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Symbol
            <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Sector
            <select className={inputClass} value={sector} onChange={(e) => setSector(e.target.value)}>
              <option value="">All sectors</option>
              {sectors.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          {CUSTOM.map(({ key, label }) => (
            <fieldset key={key} className="text-[11px] text-zinc-500 dark:text-zinc-400">
              <legend>{label}</legend>
              <div className="flex gap-1">
                {(['min', 'max'] as const).map((bound) => (
                  <input
                    key={bound}
                    type="number"
                    aria-label={`${label} ${bound}`}
                    placeholder={bound}
                    className={inputClass}
                    value={ranges[key]?.[bound] ?? ''}
                    onChange={(e) =>
                      setRanges((r) => ({ ...r, [key]: { min: '', max: '', ...r[key], [bound]: e.target.value } }))
                    }
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </Panel>

      <Glossary terms={['P/E', 'P/BV', 'EPS', 'RSI', 'Volume ×', 'Dividend', 'Market cap', 'Turnover']} />

      {!data ? (
        error ? <ErrorState message={error} onRetry={refresh} /> : <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              {formatCount(rows.length)} of {formatCount(data.rows.length)} securities
              {!data.has_fundamentals && ' · fundamentals appear after the next nightly update'}
            </span>
            <button type="button" onClick={() => downloadCsv(rows)} className="inline-flex items-center gap-1 font-medium hover:text-zinc-800 dark:hover:text-zinc-200">
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
          {rows.length === 0 ? (
            <EmptyState title="Nothing matches" description="Loosen a filter to see more securities." />
          ) : (
            <div className="thin-scrollbar max-h-[70vh] overflow-auto border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <table className="w-full whitespace-nowrap text-xs">
                <thead className="sticky top-0 z-10 bg-white text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                  <tr>
                    <th className="sticky left-0 bg-white px-3 py-2 text-left font-medium dark:bg-zinc-900">
                      <button type="button" onClick={() => sortBy('symbol')}>Symbol</button>
                    </th>
                    {COLUMNS.map((c) => (
                      <th key={c.key} className="px-3 py-2 text-right font-medium" aria-sort={sort.key === c.key ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
                        <button type="button" onClick={() => sortBy(c.key)} className="inline-flex items-center gap-0.5">
                          {c.label}
                          {sort.key === c.key && (sort.desc ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.symbol} className="border-t border-zinc-100 hover:bg-zinc-50 dark:border-zinc-800/60 dark:hover:bg-zinc-800/40">
                      <td className="sticky left-0 bg-white px-3 py-1.5 dark:bg-zinc-900">
                        <Link to={`/stocks/${row.symbol}`} className="font-medium text-zinc-900 hover:underline dark:text-zinc-100">{row.symbol}</Link>
                      </td>
                      {COLUMNS.map((c) => (
                        <td key={c.key} className={`px-3 py-1.5 text-right ${c.colored ? changeClass(row[c.key] as number) : 'text-zinc-600 dark:text-zinc-300'}`}>
                          {c.format(row[c.key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
