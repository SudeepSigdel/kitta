import { Link } from 'react-router-dom'
import { EVENT_LABELS, type CalendarEvent } from '../../lib/events'
import { bsDate } from '../../lib/bsDate'
import { formatDate } from '../../lib/format'

export function EventList({ events }: { events: CalendarEvent[] }) {
  return (
    <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
      {events.map((e) => (
        <li key={`${e.date}-${e.symbol}-${e.kind}`} className="flex flex-wrap items-baseline gap-x-3 py-2 text-sm">
          <span className="w-28 text-zinc-600 dark:text-zinc-400">
            {formatDate(e.date)}
            <span className="block text-xs">{bsDate(e.date)}</span>
          </span>
          {/* A company that has not listed yet has no page of its own. */}
          {e.symbol && !e.kind.startsWith('ipo') ? (
            <Link to={`/stocks/${e.symbol}`} className="font-bold text-zinc-900 underline-offset-2 hover:underline dark:text-white">{e.symbol}</Link>
          ) : (
            <span className="font-bold text-zinc-900 dark:text-white">{e.symbol}</span>
          )}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">{EVENT_LABELS[e.kind]}</span>
          <span className="min-w-0 basis-full text-zinc-600 dark:text-zinc-400 sm:flex-1 sm:basis-0">
            {e.url ? <a href={e.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{e.detail}</a> : e.detail}
          </span>
        </li>
      ))}
    </ul>
  )
}
