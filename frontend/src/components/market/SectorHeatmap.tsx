import { useMemo } from 'react'
import { beyondDailyLimit } from '../../lib/limits'
import { formatPercent } from '../../lib/format'
import type { MarketQuote } from '../../lib/marketApi'
import { formatCompactMoney } from '../../lib/marketFormat'
import { Panel } from './Panel'

// Full colour at a 3% average move.
const shade = (change: number) => {
  const strength = 0.15 + Math.min(Math.abs(change) / 3, 1) * 0.45
  return change >= 0 ? `rgba(16, 185, 129, ${strength})` : `rgba(244, 63, 94, ${strength})`
}

/** Each sector's move, weighted by turnover so thin listings don't dominate. */
export function SectorHeatmap({ quotes }: { quotes: MarketQuote[] }) {
  const tiles = useMemo(() => {
    const sectors = new Map<string, { turnover: number; weighted: number }>()
    for (const q of quotes) {
      if (!q.sector || q.change_pct === null || beyondDailyLimit(q.change_pct) || !q.turnover) continue
      const s = sectors.get(q.sector) ?? { turnover: 0, weighted: 0 }
      s.turnover += q.turnover
      s.weighted += q.change_pct * q.turnover
      sectors.set(q.sector, s)
    }
    return [...sectors]
      .map(([sector, s]) => ({ sector, turnover: s.turnover, change: s.weighted / s.turnover }))
      .sort((a, b) => b.turnover - a.turnover)
  }, [quotes])

  if (!tiles.length) return null
  return (
    <Panel title="Sector heatmap" caption="Turnover-weighted change today">
      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <li key={t.sector} className="rounded-md p-2.5" style={{ backgroundColor: shade(t.change) }}>
            <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-50" title={t.sector}>{t.sector}</p>
            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{formatPercent(t.change, { signed: true, digits: 2 })}</p>
            <p className="text-[11px] text-zinc-800 dark:text-zinc-100">{formatCompactMoney(t.turnover)}</p>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
