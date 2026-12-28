import { useState } from 'react'
import { MoversView } from '../components/markets/MoversView'
import { SectorsView } from '../components/markets/SectorsView'
import { OverviewView } from '../components/market/OverviewView'
import { Segmented } from '../components/market/Panel'

type Tab = 'overview' | 'movers' | 'sectors'

const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'overview', label: 'Overview' },
  { value: 'movers', label: 'Signal movers' },
  { value: 'sectors', label: 'Sectors' },
]

export function MarketsPage() {
  const [tab, setTab] = useState<Tab>('overview')

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Markets</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            {tab === 'overview'
              ? 'The whole exchange: index, turnover, breadth and who is trading.'
              : "Where price and activity are concentrated across the model-ready universe."}
          </p>
        </div>
        <Segmented options={TABS} value={tab} onChange={setTab} />
      </div>

      {tab === 'overview' ? <OverviewView /> : tab === 'movers' ? <MoversView /> : <SectorsView />}
    </div>
  )
}
