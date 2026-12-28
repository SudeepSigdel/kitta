import { AlertTriangle } from 'lucide-react'
import { usePolling } from '../../hooks/usePolling'
import { freshness, type Notice } from '../../lib/freshness'
import { fetchStatus } from '../../lib/marketApi'

const TONE = {
  warning: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200',
  quiet: 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300',
}

/** A status, not an alert: it must not interrupt a screen reader on every page. */
export function FreshnessBanner({ notice }: { notice: Notice | null }) {
  return (
    <div role="status">
      {notice && (
        <p className={`flex items-start gap-2 border-b px-4 py-2 text-sm ${TONE[notice.tone]}`}>
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </p>
      )}
    </div>
  )
}

export function StalePrices() {
  const { data, error } = usePolling(fetchStatus, [], 5 * 60_000)
  return <FreshnessBanner notice={freshness(data, Boolean(error))} />
}
