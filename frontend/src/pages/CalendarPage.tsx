import { useState } from 'react'
import { EventList } from '../components/market/EventList'
import { Segmented } from '../components/market/Panel'
import { ErrorState } from '../components/ui/ErrorState'
import { Skeleton } from '../components/ui/Skeleton'
import { usePolling } from '../hooks/usePolling'
import { useWatchlist } from '../hooks/useWatchlist'
import { fetchUpcoming, type CalendarEvent } from '../lib/events'
import { loadShares } from '../lib/myShares'

type Filter = 'all' | 'mine' | 'ipo'

export function CalendarPage() {
  const { data, error, refresh } = usePolling(fetchUpcoming, [], 60 * 60_000)
  const { symbols } = useWatchlist()
  const [shares] = useState(loadShares)
  const [filter, setFilter] = useState<Filter>('all')
  const followed = new Set([...symbols, ...shares.map((s) => s.symbol)])
  const keep: Record<Filter, (e: CalendarEvent) => boolean> = {
    all: () => true,
    mine: (e) => followed.has(e.symbol),
    ipo: (e) => e.kind.startsWith('ipo'),
  }
  const events = (data ?? []).filter(keep[filter])

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Calendar and IPOs</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Book closures, general meetings, right shares and IPOs still ahead. Refreshed each evening from ShareSansar; check
          the company's notice before you act.
        </p>
        <p className="mt-1 text-sm">
          <a href="https://iporesult.cdsc.com.np/" target="_blank" rel="noreferrer" className="font-bold text-blue-700 underline-offset-2 hover:underline dark:text-blue-400">
            Check an IPO result on CDSC
          </a>
        </p>
      </header>
      <div className="w-fit">
        <Segmented<Filter>
          options={[{ value: 'all', label: 'Everything' }, { value: 'mine', label: 'My shares and watchlist' }, { value: 'ipo', label: 'IPOs' }]}
          value={filter}
          onChange={setFilter}
        />
      </div>
      {!data && error ? (
        <ErrorState message="The calendar could not be loaded." onRetry={refresh} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : events.length ? (
        <EventList events={events} />
      ) : (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {filter === 'mine' && !followed.size
            ? 'Add shares or watch a stock, and their dates show here.'
            : 'No dates have been announced for this yet.'}
        </p>
      )}
    </div>
  )
}
