/** Gathers and restores everything held on this device, for every person. */
import { getAlerts, setAlerts } from '../hooks/useAlerts'
import { loadEvents, storeEvents } from '../components/market/DividendTracker'
import { loadShares, storeShares } from './myShares'
import { keyFor, loadPeople, ME, readList, storePeople, writeList, type Sale } from './portfolios'
import type { Backup } from './shareEvents'

const salesOf = (id: string) => readList<Sale>(keyFor('share-sales', id))

export function gatherBackup(): Backup {
  return {
    app: 'kitta',
    version: 1,
    shares: loadShares(),
    events: loadEvents(),
    sales: salesOf(ME.id),
    alerts: getAlerts(),
    people: loadPeople()
      .filter((p) => p.id !== ME.id)
      .map((p) => ({ ...p, shares: loadShares(p.id), events: loadEvents(p.id), sales: salesOf(p.id) })),
  }
}

/** Replaces what is on the device. False when the browser would not keep it. */
export function restoreBackup(backup: Backup): boolean {
  const people = backup.people ?? []
  const results = [
    storeShares(backup.shares),
    storeEvents(backup.events),
    writeList(keyFor('share-sales', ME.id), backup.sales ?? []),
    storePeople(people.map(({ id, name }) => ({ id, name }))),
    ...people.flatMap((p) => [storeShares(p.shares, p.id), storeEvents(p.events, p.id), writeList(keyFor('share-sales', p.id), p.sales)]),
  ]
  setAlerts(backup.alerts)
  return results.every(Boolean)
}
