import { useState } from 'react'
import { useStocksContext } from '../../context/StocksContext'
import { useSignal } from '../../hooks/useSignal'
import { formatDate } from '../../lib/format'
import { verdictSummary } from '../../lib/verdict'
import { ModelCaveat } from '../market/ModelCaveat'
import { StaleSignals } from '../market/StaleSignals'
import { PositionHelper } from './PositionHelper'

/** The model's reading, last on the page and closed until asked for. */
export function ModelExperiment({ symbol, price }: { symbol: string; price: number | null }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="border-t border-zinc-200 pt-3 dark:border-zinc-800" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-bold text-zinc-900 dark:text-zinc-100">
        Model experiment (not advice)
      </summary>
      {open && <Reading symbol={symbol} price={price} />}
    </details>
  )
}

function Reading({ symbol, price }: { symbol: string; price: number | null }) {
  const { family } = useStocksContext()
  const { signal, error } = useSignal(symbol, family)

  if (error) return <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">No model reading is available for {symbol}.</p>
  if (!signal) return <p role="status" className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">Loading…</p>

  return (
    <div className="mt-3 space-y-3">
      <ModelCaveat />
      <StaleSignals signalDate={signal.date} />
      <p className="text-sm text-zinc-800 dark:text-zinc-200">
        {verdictSummary(signal.verdict)} Read from prices up to {signal.date ? formatDate(signal.date) : 'an unknown date'}.
      </p>
      <p className="max-w-prose text-xs text-zinc-600 dark:text-zinc-400">
        It looks only at recent prices and volume and knows nothing about the company or the news.
      </p>
      <PositionHelper symbol={symbol} currentPrice={price} currentBuyConfidence={signal.buy_confidence} />
    </div>
  )
}
