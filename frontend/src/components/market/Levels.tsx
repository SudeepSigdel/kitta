import { formatDate, formatPrice } from '../../lib/format'
import { pivotLevels } from '../../lib/levels'
import type { Bar } from '../../lib/marketApi'
import { Panel, Stat } from './Panel'

export function Levels({ bar }: { bar: Bar }) {
  if (bar.h == null || bar.l == null || bar.h <= bar.l) return null
  const { support, pivot, resistance } = pivotLevels(bar.h, bar.l, bar.c)
  return (
    <Panel title="Support and resistance" caption={`Pivot points from the range on ${formatDate(bar.t)}. A common reference that traders watch, not a forecast.`}>
      <div className="grid grid-cols-3 gap-4 sm:grid-cols-5">
        <Stat label="Support 2" value={formatPrice(support[1])} />
        <Stat label="Support 1" value={formatPrice(support[0])} />
        <Stat label="Pivot" value={formatPrice(pivot)} />
        <Stat label="Resistance 1" value={formatPrice(resistance[0])} />
        <Stat label="Resistance 2" value={formatPrice(resistance[1])} />
      </div>
    </Panel>
  )
}
