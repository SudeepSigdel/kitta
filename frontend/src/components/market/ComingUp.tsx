import { Link } from 'react-router-dom'
import { usePolling } from '../../hooks/usePolling'
import { comingUp, fetchUpcoming } from '../../lib/events'
import { useLang } from '../../lib/i18n'
import { EventList } from './EventList'
import { Panel } from './Panel'

/** Dates that need action: book closures for held shares, and IPOs. */
export function ComingUp({ held }: { held: string[] }) {
  const { t } = useLang()
  const { data } = usePolling(fetchUpcoming, [], 60 * 60_000)
  const events = comingUp(data ?? [], held, 14)
  if (!events.length) return null
  return (
    <Panel title={t('Coming up')} action={<Link to="/calendar" className="text-sm font-bold text-blue-700 dark:text-blue-400">{t('Full calendar')}</Link>}>
      <EventList events={events.slice(0, 6)} />
    </Panel>
  )
}
