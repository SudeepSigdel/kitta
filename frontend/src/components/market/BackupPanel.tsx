import { useState, type ChangeEvent } from 'react'
import { gatherBackup, restoreBackup } from '../../lib/backup'
import { localDate } from '../../lib/format'
import { saveText } from '../../lib/native'
import { parseBackup, type Backup } from '../../lib/shareEvents'
import { Panel } from './Panel'

const button = 'rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-bold text-zinc-800 dark:border-zinc-600 dark:text-zinc-100'

const holdings = (backup: Backup) => backup.shares.length + (backup.people ?? []).reduce((n, p) => n + p.shares.length, 0)

/** Holdings live only in this browser, so they need a way out and back. */
export function BackupPanel({ onRestored }: { onRestored: () => void }) {
  const [pending, setPending] = useState<Backup | null>(null)
  const [message, setMessage] = useState('')

  const save = () =>
    saveText(`kitta-backup-${localDate()}.json`, JSON.stringify(gatherBackup(), null, 2), 'application/json')

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const backup = parseBackup(await file.text())
    setPending(backup)
    setMessage(backup ? '' : 'That file is not a Kitta backup, so nothing was changed.')
  }

  const replace = (backup: Backup) => {
    const kept = restoreBackup(backup)
    setPending(null)
    setMessage(kept ? 'Restored.' : 'This browser would not save all of it.')
    onRestored()
  }

  return (
    <Panel title="Backup" caption="Your holdings, sales, entries and alerts exist only in this browser. Keep a copy.">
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
              Replace what is here ({holdings(gatherBackup())} holdings) with the file’s {holdings(pending)} holdings for{' '}
              {(pending.people?.length ?? 0) + 1} {pending.people?.length ? 'people' : 'person'} and {pending.alerts.length} alerts?
            </p>
            <button type="button" className={button} onClick={() => replace(pending)}>Replace</button>{' '}
            <button type="button" className={button} onClick={() => setPending(null)}>Cancel</button>
          </div>
        )}
      </div>
    </Panel>
  )
}
