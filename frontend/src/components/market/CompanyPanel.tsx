import { formatPrice } from '../../lib/format'
import type { Company } from '../../lib/marketApi'
import { formatCompactMoney } from '../../lib/marketFormat'
import { Panel, Stat } from './Panel'

const fixed = (v: number | null | undefined, digits = 2) => (v === null || v === undefined ? '—' : v.toFixed(digits))

export function CompanyPanel({ company }: { company: Company }) {
  const { quote, fundamentals: f } = company
  if (!f) return null

  const price = quote?.price ?? null
  // Ratios follow the current price rather than the one on the source page.
  const pe = price && f.eps && f.eps > 0 ? price / f.eps : null
  const pbv = price && f.book_value && f.book_value > 0 ? price / f.book_value : null
  const range = f.week52_high && f.week52_low && f.week52_high > f.week52_low ? f.week52_high - f.week52_low : null
  const position = price && range ? Math.min(Math.max((price - (f.week52_low as number)) / range, 0), 1) : null

  return (
    <Panel title="Company" caption={f.sector ?? undefined}>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Market cap" value={formatCompactMoney(price && f.shares_outstanding ? price * f.shares_outstanding : null)} />
        <Stat label="EPS" value={fixed(f.eps)} note={f.eps_period ?? undefined} />
        <Stat label="P/E" value={fixed(pe, 1)} />
        <Stat label="Book value" value={fixed(f.book_value)} />
        <Stat label="P/BV" value={fixed(pbv)} />
        <Stat label="Cash dividend" value={f.dividend_pct === null ? '—' : `${fixed(f.dividend_pct)}%`} note={f.dividend_period ?? undefined} />
        <Stat label="Bonus shares" value={f.bonus_pct == null ? '—' : `${fixed(f.bonus_pct)}%`} note={f.bonus_period ?? undefined} />
        <Stat label="1-year price change" value={f.year_yield_pct === null ? '—' : `${fixed(f.year_yield_pct)}%`} />
        <Stat label="120 / 180-day avg" value={`${formatPrice(f.avg_120d)} / ${formatPrice(f.avg_180d)}`} />
      </div>

      {position !== null && (
        <div className="mt-4">
          <p className="mb-1 text-[11px] text-zinc-500 dark:text-zinc-400">52-week range</p>
          <div className="relative h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800">
            <span className="absolute -top-1 h-3.5 w-1 -translate-x-1/2 rounded bg-blue-500" style={{ left: `${position * 100}%` }} />
          </div>
          <p className="mt-1 flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>{formatPrice(f.week52_low)}</span>
            <span>{formatPrice(f.week52_high)}</span>
          </p>
        </div>
      )}

      {!!f.dividends?.length && (
        <details className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
          <summary className="cursor-pointer font-medium">Cash dividend history</summary>
          <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4">
            {f.dividends.map((d, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span>FY {d.fiscal_year}</span>
                <span className="text-zinc-800 dark:text-zinc-200">{fixed(d.percent)}%</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Panel>
  )
}
