import { Link } from 'react-router-dom'
import { formatDayChange } from '../../lib/limits'
import { useMemo } from 'react'
import { formatDate, formatPrice } from '../../lib/format'
import type { Bar, Company } from '../../lib/marketApi'
import { changeClass, formatCompactMoney, formatCount } from '../../lib/marketFormat'
import { CompanyPanel } from './CompanyPanel'
import { HistoryChart } from './HistoryChart'
import { Panel, Stat } from './Panel'

/** Research view for a security the signal model does not cover. */
export function MarketOnlyStock({ company, bars }: { company: Company; bars: Bar[] }) {
  const series = useMemo(
    () => [{ label: company.symbol, color: '#ff5a1f', points: bars.map((b) => ({ time: b.t, value: b.c, volume: b.v })) }],
    [company.symbol, bars]
  )
  const quote = company.quote

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div>
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">{company.symbol}</h1>
          <span className="text-2xl text-zinc-900 dark:text-zinc-50">{formatPrice(quote?.price ?? bars[bars.length - 1]?.c)}</span>
          {quote && (
            <span className={`text-sm font-medium ${changeClass(quote.change_pct)}`}>
              {formatDayChange(quote.change_pct, 2)}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {company.session_date && `Session of ${formatDate(company.session_date)} · `}
          No model signal for this security: it is too new or too thinly traded to score.
        </p>
      </div>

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

      {bars.length > 1 && (
        <Panel title="Price history" action={<Link to={`/chart/${company.symbol}`} className="text-sm font-bold text-blue-700 dark:text-blue-400">Open full chart</Link>}>
          <HistoryChart series={series} height={300} />
        </Panel>
      )}

      <CompanyPanel company={company} />
    </div>
  )
}
