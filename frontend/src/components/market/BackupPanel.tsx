import { useState, type ChangeEvent } from 'react'
import { getAlerts, setAlerts } from '../../hooks/useAlerts'
import type { OwnedShare } from '../../lib/meroshare'
import { parseBackup, type Backup, type ShareEvent } from '../../lib/shareEvents'
import { Panel } from './Panel'

const button = 'rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-bold text-zinc-800 dark:border-zinc-600 dark:text-zinc-100'

interface Props {
  shares: OwnedShare[]
  events: ShareEvent[]
  onRestore: (backup: Backup) => void
}

/** Holdings live only in this browser, so they need a way out and back. */
export function BackupPanel({ shares, events, onRestore }: Props) {
  const [pending, setPending] = useState<Backup | null>(null)
  const [message, setMessage] = useState('')

  const save = () => {
    const backup: Backup = { app: 'kitta', version: 1, shares, events, alerts: getAlerts() }
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `kitta-backup-${new Date().toISOString().slice(0, 10)}.json` })
    link.click()
    URL.revokeObjectURL(url)
  }

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const backup = parseBackup(await file.text())
    setPending(backup)
    setMessage(backup ? '' : 'That file is not a Kitta backup, so nothing was changed.')
  }

  return (
    <Panel title="Backup" caption="Your holdings, entries and alerts exist only in this browser. Keep a copy.">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={save}>Download backup</button>
        <label className={`${button} cursor-pointer focus-within:outline focus-within:outline-2`}>
          Restore from file
          <input type="file" accept="application/json,.json" className="sr-only" onChange={pick} />
        </label>
      </div>
      <div role="status" className="mt-2 text-sm text-zinc-800 dark:text-zinc-200">
        {message && <p>{message}</p>}
        {pending && (
          <div className="space-y-2">
            <p>
              Replace what is here ({shares.length} holdings) with the file's {pending.shares.length} holdings, {pending.events.length}{' '}
              entries and {pending.alerts.length} alerts?
            </p>
            <button type="button" className={button} onClick={() => { onRestore(pending); setAlerts(pending.alerts); setPending(null); setMessage('Restored.') }}>Replace</button>{' '}
            <button type="button" className={button} onClick={() => setPending(null)}>Cancel</button>
          </div>
        )}
      </div>
    </Panel>
  )
}
