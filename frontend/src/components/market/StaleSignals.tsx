import { AlertTriangle } from 'lucide-react'
import { useQuotes } from '../../hooks/useQuotes'
import { formatDate } from '../../lib/format'

const MAX_AGE_DAYS = 7

/** Says so plainly when the model's data is well behind the market. */
export function StaleSignals({ signalDate }: { signalDate: string | undefined }) {
  const snapshot = useQuotes()
  if (!signalDate || !snapshot) return null
  const days = (Date.parse(snapshot.session_date) - Date.parse(signalDate)) / 86_400_000
  if (!(days > MAX_AGE_DAYS)) return null

  return (
    <p role="alert" className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        These signals and indicators were computed on {formatDate(signalDate)}, but the market has traded up to{' '}
        {formatDate(snapshot.session_date)}. Do not act on them until the data update catches up.
      </span>
    </p>
  )
}
