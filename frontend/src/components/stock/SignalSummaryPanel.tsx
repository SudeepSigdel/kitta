import { getSupportingFactors, getWarningFactors } from '../../lib/signalFactors'
import { verdictSummary } from '../../lib/verdict'
import type { SignalDetail } from '../../types'
import { ConfidenceMeter } from '../ui/ConfidenceMeter'

export function SignalSummaryPanel({ signal }: { signal: SignalDetail }) {
  const supporting = getSupportingFactors(signal)
  const warnings = getWarningFactors(signal)

  return (
    <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <ConfidenceMeter label="Up score" value={signal.buy_confidence} tone="buy" />
        <ConfidenceMeter label="Down score" value={signal.sell_confidence} tone="sell" />
        <ConfidenceMeter label="Against other stocks" value={signal.relative_strength} />
      </div>

      {signal.relative_strength_note && (
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
          Against other stocks: how the model ranks it against the average share. A stock can rank high and still fall.
        </p>
      )}

      <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">{verdictSummary(signal.verdict)}</p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            Pointing up
          </p>
          {supporting.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Nothing in particular.</p>
          ) : (
            <ul className="space-y-1.5">
              {supporting.map((f) => (
                <li key={f.label} className="flex gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-emerald-500" />
                  <span>
                    {f.label}
                    {f.detail && <span className="text-zinc-500 dark:text-zinc-400"> — {f.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            Pointing down
          </p>
          {warnings.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Nothing in particular.</p>
          ) : (
            <ul className="space-y-1.5">
              {warnings.map((f) => (
                <li key={f.label} className="flex gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-rose-500" />
                  <span>
                    {f.label}
                    {f.detail && <span className="text-zinc-500 dark:text-zinc-400"> — {f.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
