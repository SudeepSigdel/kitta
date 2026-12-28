import type { SignalDetail } from '../../types'

export function ModelContextPanel({ signal }: { signal: SignalDetail }) {
  return (
    <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">What the model is seeing</p>
      <p className="mt-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
        An experimental model scores how {signal.symbol} might move over the next 10 trading days from recent prices,
        momentum (RSI, MACD), Bollinger bands and volume. It knows nothing about the company or the news. In testing
        it did not reliably beat chance.
      </p>
    </div>
  )
}
