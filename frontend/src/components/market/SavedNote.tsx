import { formatDate } from '../../lib/format'

/** Says plainly that the figures on screen are old ones kept on this device. */
export function SavedNote({ date, failed }: { date: string; failed: boolean }) {
  return (
    <p role="status" className="text-sm font-bold text-amber-800 dark:text-amber-300">
      {failed ? 'Could not update. ' : 'Updating… '}These are saved figures from {formatDate(date)}.
    </p>
  )
}
