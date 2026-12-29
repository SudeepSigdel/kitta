import { useState, type FormEvent } from 'react'
import { usePolling } from '../../hooks/usePolling'
import { formatMoney } from '../../lib/format'
import { fetchCompany } from '../../lib/marketApi'
import type { OwnedShare } from '../../lib/meroshare'
import { keyFor } from '../../lib/portfolios'
import { cashReceived, costAfterCash, estimate, isEvent, withNewShares, type ShareEvent } from '../../lib/shareEvents'
import { Panel } from './Panel'

const field = 'rounded-lg bg-zinc-100 px-2 py-1.5 text-sm text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
const button = 'rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-bold text-zinc-800 dark:border-zinc-600 dark:text-zinc-100'
const note = 'max-w-prose text-xs text-zinc-600 dark:text-zinc-400'
const KINDS = { cash: 'Cash dividend', bonus: 'Bonus shares', right: 'Right shares' }

// The holder's own records, so not under the 'saved:' prefix that marks disposable copies of server data.
const KEY = 'share-events'

export function loadEvents(person = 'me'): ShareEvent[] {
  try {
    const stored = JSON.parse(localStorage.getItem(keyFor(KEY, person)) ?? '[]')
    return Array.isArray(stored) ? stored.filter(isEvent) : []
  } catch {
    return []
  }
}

/** False when the browser would not keep them. */
export function storeEvents(events: ShareEvent[], person = 'me'): boolean {
  try {
    localStorage.setItem(keyFor(KEY, person), JSON.stringify(events))
    return true
  } catch {
    return false
  }
}

/** Numbers stay as typed until saved, so that "0.5" can be typed at all. */
type Draft = Omit<ShareEvent, 'percent' | 'shares' | 'price'> & { percent: string; shares: string; price: string }
const shown = (n: number) => (n ? String(n) : '')
const toDraft = (e: ShareEvent): Draft => ({ ...e, percent: shown(e.percent), shares: shown(e.shares), price: shown(e.price) })

interface Props {
  shares: OwnedShare[]
  events: ShareEvent[]
  onEvents: (events: ShareEvent[]) => void
  onHolding: (holding: OwnedShare) => void
}

export function DividendTracker({ shares, events, onEvents, onHolding }: Props) {
  const [symbol, setSymbol] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const holding = shares.find((s) => s.symbol === symbol) ?? shares[0]
  const { data, error } = usePolling(() => (holding ? fetchCompany(holding.symbol) : Promise.resolve(null)), [holding?.symbol])
  if (!holding) return null

  const facts = data?.symbol === holding.symbol ? data.fundamentals : null
  const mine = events.filter((e) => e.symbol === holding.symbol)
  const after = costAfterCash(holding, events)
  const recorded = (kind: ShareEvent['kind'], year: string) => mine.some((e) => e.kind === kind && e.year === year)
  const start = (kind: ShareEvent['kind'], year = '', percent = 0) =>
    setDraft(toDraft({ id: `${Date.now()}`, symbol: holding.symbol, kind, year, percent, shares: kind === 'right' ? 0 : holding.qty, price: kind === 'right' ? 100 : 0 }))

  const announced = [
    ...(facts?.dividends ?? []).filter((d) => (d.percent ?? 0) > 0).slice(0, 4).map((d) => ({ kind: 'cash' as const, year: d.fiscal_year, percent: d.percent as number })),
    ...(facts?.bonus_pct && facts.bonus_period ? [{ kind: 'bonus' as const, year: facts.bonus_period, percent: facts.bonus_pct }] : []),
  ]

  const saveDraft = (event: FormEvent) => {
    event.preventDefault()
    if (!draft) return
    const entry: ShareEvent = { ...draft, percent: Number(draft.percent), shares: Number(draft.shares), price: Number(draft.price) }
    if (!isEvent(entry)) return
    onEvents([...events.filter((e) => e.id !== entry.id), entry])
    setDraft(null)
  }

  const number = (key: 'percent' | 'shares' | 'price', label: string) => (
    <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
      {label}
      <input type="number" min="0" step="any" required className={`${field} w-32`} value={draft![key]} onChange={(e) => setDraft({ ...draft!, [key]: e.target.value })} />
    </label>
  )

  return (
    <Panel title="Dividends, bonus and rights" caption="Record what you actually received. Amounts are estimates.">
      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          Share
          <select className={field} value={holding.symbol} onChange={(e) => { setSymbol(e.target.value); setDraft(null); setConfirming(null) }}>
            {shares.map((s) => <option key={s.symbol}>{s.symbol}</option>)}
          </select>
        </label>

        {announced.length > 0 && (
          <ul className="space-y-1 text-sm text-zinc-800 dark:text-zinc-200">
            {announced.map((a) => (
              <li key={`${a.kind}-${a.year}-${a.percent}`} className="flex flex-wrap items-center gap-2">
                <span>{KINDS[a.kind]} {a.percent}% for FY {a.year}</span>
                {recorded(a.kind, a.year) ? <span className="text-xs">recorded</span> : (
                  <button type="button" className={button} onClick={() => start(a.kind, a.year, a.percent)}>I received this</button>
                )}
              </li>
            ))}
          </ul>
        )}
        {error && <p role="status" className={note}>Announcements could not be loaded. You can still add entries yourself.</p>}
        <p className={note}>
          The list shows recent cash dividends and only the latest bonus. It does not show book-close dates, so it cannot tell
          whether you held the shares in time.
        </p>

        <div className="flex flex-wrap gap-2">
          {(['cash', 'bonus', 'right'] as const).map((kind) => (
            <button key={kind} type="button" className={button} onClick={() => start(kind)}>Add {KINDS[kind].toLowerCase()}</button>
          ))}
        </div>

        {draft && (
          <form onSubmit={saveDraft} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400">
              Fiscal year
              <input className={`${field} w-28`} value={draft.year} placeholder="082-083" onChange={(e) => setDraft({ ...draft, year: e.target.value })} />
            </label>
            {draft.kind !== 'right' && number('percent', 'Percent declared')}
            {number('shares', draft.kind === 'right' ? 'Shares you bought' : 'Shares you held then')}
            {draft.kind === 'right' && number('price', 'Paid per share')}
            <button type="submit" className={button}>Save</button>
            <button type="button" className={button} onClick={() => setDraft(null)}>Cancel</button>
          </form>
        )}

        {mine.length > 0 && (
          <ul className="space-y-2 text-sm text-zinc-800 dark:text-zinc-200">
            {mine.map((e) => {
              const worth = estimate(e)
              const after = withNewShares(holding, worth.newShares, worth.paid)
              return (
                <li key={e.id} className="border-t border-zinc-200 pt-2 dark:border-zinc-800">
                  <p>
                    <b>{KINDS[e.kind]}</b> {e.year && `FY ${e.year}: `}
                    {e.kind === 'cash' && `about ${formatMoney(worth.cash)} after ${formatMoney(worth.tax)} tax`}
                    {e.kind === 'bonus' && `about ${worth.newShares} new shares; tax about ${formatMoney(worth.tax)}`}
                    {e.kind === 'right' && `${e.shares} shares at ${formatMoney(e.price)}`}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <button type="button" className={button} onClick={() => setDraft(toDraft(e))}>Edit</button>
                    <button type="button" className={button} onClick={() => onEvents(events.filter((x) => x.id !== e.id))}>Remove</button>
                    {worth.newShares > 0 && !e.applied && confirming !== e.id && (
                      <button type="button" className={button} onClick={() => setConfirming(e.id)}>Add to my holding…</button>
                    )}
                    {e.applied && <span className="text-xs">Added to your holding. Removing this entry does not undo that.</span>}
                  </div>
                  {confirming === e.id && (
                    <div className="mt-2 space-y-2">
                      <p>
                        {holding.symbol}: {holding.qty} shares at {holding.wacc.toFixed(2)} becomes <b>{after.qty} at {after.wacc.toFixed(2)}</b>.
                      </p>
                      <p className={note}>
                        Only do this if your holding does not already include these shares; a recent Meroshare import does. Meroshare may
                        count bonus shares at a cost of their own, so prefer the WACC in your My WACC report.
                      </p>
                      <button type="button" className={button} onClick={() => { onHolding(after); onEvents(events.map((x) => (x.id === e.id ? { ...x, applied: true } : x))); setConfirming(null) }}>
                        Change my holding
                      </button>{' '}
                      <button type="button" className={button} onClick={() => setConfirming(null)}>Keep it as it is</button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {cashReceived(events, holding.symbol) > 0 && (
          <p className="text-sm text-zinc-800 dark:text-zinc-200">
            Cash received from {holding.symbol}: about <b>{formatMoney(cashReceived(events, holding.symbol))}</b>.{' '}
            {after === null ? (
              'Cost per share after that cash is not shown, because some of it was paid on more shares than you hold now.'
            ) : (
              <>Cost per share after that cash: about <b>{after.toFixed(2)}</b> (your WACC for tax stays {holding.wacc.toFixed(2)}).</>
            )}
          </p>
        )}
      </div>
    </Panel>
  )
}
