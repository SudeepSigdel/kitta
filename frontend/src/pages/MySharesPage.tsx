import { BackupPanel } from '../components/market/BackupPanel'
import { SellForm } from '../components/market/SellForm'
import { keyFor, loadPeople, ME, readList, sell, storePeople, undoSale, writeList, type Person, type Sale } from '../lib/portfolios'
import { DividendTracker, loadEvents, storeEvents } from '../components/market/DividendTracker'
import { withNewShares, type ShareEvent } from '../lib/shareEvents'
import { Trash2, Upload } from 'lucide-react'
import { Glossary } from '../components/ui/Glossary'
import { formatDayChange } from '../lib/limits'
import { RatesPicker } from '../components/market/RatesPicker'
import { useCgtRates } from '../hooks/useCgtRates'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Panel, Stat } from '../components/market/Panel'
import { EmptyState } from '../components/ui/EmptyState'
import { useQuotes } from '../hooks/useQuotes'
import { useLang } from '../lib/i18n'
import { formatDate, formatMoney, formatPrice, localDate } from '../lib/format'
import { changeClass, formatCount } from '../lib/marketFormat'
import { parseHoldings, type OwnedShare } from '../lib/meroshare'
import { loadShares, missingPriceNote, storeShares, valueShares } from '../lib/myShares'

// On a phone the cost moves under the symbol and the day's change under the worth.
const PHONE_HIDDEN = new Set(['Kitta', 'WACC', 'Price', 'Today'])

const inputClass =
  'w-28 rounded-lg border border-transparent bg-zinc-100 px-2 py-1.5 text-sm text-zinc-900 outline-none focus:border-blue-400 dark:bg-zinc-800 dark:text-zinc-100'

export function MySharesPage() {
  const { t } = useLang()
  const [people, setPeople] = useState(loadPeople)
  const [selected, setSelected] = useState(ME.id)
  const [name, setName] = useState<string | null>(null)
  const [restores, setRestores] = useState(0)
  // Bumped on every change to anyone's holdings, so the household total is read again.
  const [, setChanges] = useState(0)
  const person = people.find((p) => p.id === selected) ?? ME

  const addPerson = (event: FormEvent) => {
    event.preventDefault()
    if (!name?.trim()) return
    const added = { id: `p${Date.now().toString(36)}`, name: name.trim().slice(0, 24) }
    const next = [...people, added]
    storePeople(next)
    setPeople(next)
    setSelected(added.id)
    setName(null)
  }

  const removePerson = () => {
    if (!window.confirm(`Remove ${person.name} and everything recorded for them on this device?`)) return
    const next = people.filter((p) => p.id !== person.id)
    storeShares([], person.id)
    storeEvents([], person.id)
    writeList(keyFor('share-sales', person.id), [])
    storePeople(next)
    setPeople(next)
    setSelected(ME.id)
  }

  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-bold ${on ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900' : 'border-zinc-300 text-zinc-800 dark:border-zinc-600 dark:text-zinc-100'}`

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">{t('My shares')}</h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
          What you hold, what it is worth today, and what you would keep if you sold.
          Your holdings stay in this browser and are never uploaded.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Whose shares">
        {people.length > 1 && people.map((p) => (
          <button key={p.id} type="button" aria-pressed={p.id === person.id} onClick={() => setSelected(p.id)} className={chip(p.id === person.id)}>{p.name}</button>
        ))}
        {name === null ? (
          <button type="button" onClick={() => setName('')} className="text-sm font-bold text-blue-700 dark:text-blue-400">{t('Add a family member')}</button>
        ) : (
          <form onSubmit={addPerson} className="flex gap-2">
            <input autoFocus aria-label="Their name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            <button type="submit" className="text-sm font-bold text-blue-700 dark:text-blue-400">Add</button>
            <button type="button" onClick={() => setName(null)} className="text-sm text-zinc-600 dark:text-zinc-400">Cancel</button>
          </form>
        )}
        {person.id !== ME.id && (
          <button type="button" onClick={removePerson} className="ml-auto text-xs font-medium text-zinc-600 hover:text-rose-600 dark:text-zinc-400">Remove {person.name}</button>
        )}
      </div>

      {people.length > 1 && <Everyone people={people} />}
      <Portfolio key={`${person.id}-${restores}`} person={person.id} onChange={() => setChanges((n) => n + 1)} />
      <BackupPanel onRestored={() => { setPeople(loadPeople()); setRestores((n) => n + 1) }} />
    </div>
  )
}

/** The household's total, read from storage. */
function Everyone({ people }: { people: Person[] }) {
  const snapshot = useQuotes()
  const [rates] = useCgtRates()
  const { totals, priced } = valueShares(people.flatMap((p) => loadShares(p.id)), snapshot?.quotes ?? [], rates)
  if (!priced) return null
  return (
    <p className="text-sm text-zinc-700 dark:text-zinc-300">
      Everyone together: <strong>{formatMoney(totals.value)}</strong> today, <span className={changeClass(totals.profit)}>{formatMoney(totals.profit, { signed: true })}</span> if sold.
    </p>
  )
}

function Portfolio({ person, onChange }: { person: string; onChange: () => void }) {
  const { t } = useLang()
  const [shares, setShares] = useState(() => loadShares(person))
  const [sales, setSales] = useState(() => readList<Sale>(keyFor('share-sales', person)))
  const [selling, setSelling] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [form, setForm] = useState({ symbol: '', qty: '', wacc: '' })
  const [events, setEvents] = useState(() => loadEvents(person))
  const snapshot = useQuotes()

  const save = (next: OwnedShare[]) => {
    setShares(next)
    if (!storeShares(next, person)) setMessage('This browser would not save your holdings, so they will be gone after a reload.')
    onChange()
  }

  const saveEvents = (next: ShareEvent[]) => {
    setEvents(next)
    if (!storeEvents(next, person)) setMessage('This browser would not save your entries, so they will be gone after a reload.')
  }

  const merge = (incoming: OwnedShare[]) => {
    const bySymbol = new Map(shares.map((s) => [s.symbol, s]))
    incoming.forEach((s) => bySymbol.set(s.symbol, s))
    save([...bySymbol.values()])
  }

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const { holdings, error } = parseHoldings(await file.text())
    if (holdings.length) merge(holdings)
    setMessage(error ?? `Imported ${holdings.length} holdings.`)
  }

  const add = (event: FormEvent) => {
    event.preventDefault()
    const item = { symbol: form.symbol.trim().toUpperCase(), qty: Number(form.qty), wacc: Number(form.wacc) }
    if (!item.symbol || !(item.qty > 0) || !(item.wacc > 0)) return
    const held = shares.find((s) => s.symbol === item.symbol)
    const after = held ? withNewShares(held, item.qty, item.wacc) : item
    merge([after])
    setMessage(
      held
        ? `Added to your ${item.symbol}: now ${formatCount(after.qty)} kitta at ${after.wacc.toFixed(2)} each. To correct a mistake, remove it and add it again.`
        : null
    )
    setForm({ symbol: '', qty: '', wacc: '' })
  }

  const [rates, setRates] = useCgtRates()

  const saveSales = (next: Sale[]) => {
    setSales(next)
    if (!writeList(keyFor('share-sales', person), next)) setMessage('This browser would not save your sales, so they will be gone after a reload.')
  }

  const recordSale = (holding: OwnedShare, qty: number, price: number, longTerm: boolean) => {
    const result = sell(holding, qty, price, longTerm, rates, localDate())
    if (!result) return
    save(result.left ? shares.map((s) => (s.symbol === holding.symbol ? result.left! : s)) : shares.filter((s) => s.symbol !== holding.symbol))
    saveSales([result.sale, ...sales])
    setSelling(null)
    setMessage(`Sale recorded: ${formatMoney(result.sale.profit, { signed: true })} after fees and tax.`)
  }

  const undo = (sale: Sale) => {
    const restored = undoSale(shares.find((s) => s.symbol === sale.symbol), sale)
    merge([restored])
    saveSales(sales.filter((s) => s.id !== sale.id))
  }

  const held = shares.find((s) => s.symbol === selling)
  const { rows, totals, priced: pricedCount, unpriced, adjusted } = valueShares(shares, snapshot?.quotes ?? [], rates)
  const money = (value: number, signed = false) => (pricedCount ? formatMoney(value, { signed }) : '—')
  const priced = rows.filter((r) => r.value !== null)
  // Before the first prices arrive everything is unpriced; the cards already say they are loading.
  const missing = snapshot ? missingPriceNote(unpriced, shares.length) : null
  const warning = 'mt-3 max-w-prose text-sm font-medium text-amber-800 dark:text-amber-300'

  const bySector = new Map<string, number>()
  priced.forEach((r) => bySector.set(r.quote?.sector ?? 'Other', (bySector.get(r.quote?.sector ?? 'Other') ?? 0) + (r.value ?? 0)))

  const extras = (
    <>
      {sales.length > 0 && (
        <Panel title={t('Sold')} caption={`Realised profit so far: ${formatMoney(sales.reduce((n, s) => n + s.profit, 0), { signed: true })}, after fees and tax`}>
          <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {sales.map((s) => (
              <li key={s.id} className="flex flex-wrap items-baseline gap-x-3 py-2 text-zinc-700 dark:text-zinc-300">
                <span className="font-bold text-zinc-900 dark:text-white">{s.symbol}</span>
                <span>{formatCount(s.qty)} at {formatPrice(s.price)}, {formatDate(s.date)}</span>
                <span className={`ml-auto font-bold ${changeClass(s.profit)}`}>{formatMoney(s.profit, { signed: true })}</span>
                <button type="button" aria-label={`Undo sale of ${s.symbol}`} onClick={() => undo(s)} className="text-xs font-medium text-zinc-600 underline dark:text-zinc-400">Undo</button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <DividendTracker shares={shares} events={events} onEvents={saveEvents} onHolding={(holding) => merge([holding])} />
    </>
  )

  return (
    <>
      <Panel title={t('Add holdings')} caption="Import the My WACC report from Meroshare as CSV, or type each purchase. Buying more of a share you hold averages the cost.">
        <div className="flex flex-wrap items-end gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-bold text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900">
            <Upload className="h-4 w-4" /> Import CSV
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={upload} />
          </label>
          <form onSubmit={add} className="flex flex-wrap gap-2">
            <input aria-label="Symbol" placeholder="Symbol" className={inputClass} value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} />
            <input aria-label="Quantity" placeholder="Kitta" type="number" min="1" className={inputClass} value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} />
            <input aria-label="Price paid per share" placeholder="Price paid" type="number" min="0" step="any" className={inputClass} value={form.wacc} onChange={(e) => setForm({ ...form, wacc: e.target.value })} />
            <button type="submit" className="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-200">Add</button>
          </form>
        </div>
        {message && <p role="status" className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">{message}</p>}
      </Panel>

      {shares.length === 0 ? (
        <div className="space-y-3">
          <EmptyState title="No holdings yet" description="Type the stock’s short code (such as NABIL), how many shares you have, and what each one cost you. Or import your Meroshare file." />
          <Glossary terms={['Kitta', 'WACC']} />
        </div>
      ) : (
        <>
          <Panel caption={undefined}>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label={t('Worth today')} value={money(totals.value)} note={snapshot ? `Prices of ${formatDate(snapshot.session_date)}` : 'Loading prices'} />
              <Stat label={t('Invested')} value={money(totals.cost)} />
              <Stat label={t('Today')} value={money(totals.today, true)} valueClass={changeClass(totals.today)} />
              <Stat
                label={t('Profit if sold now')}
                value={money(totals.profit, true)}
                valueClass={changeClass(totals.profit)}
                note={`After fees and ${rates.short * 100}% short-term tax (rate unconfirmed)`}
              />
            </div>
            {missing && <p role="status" className={warning}>{missing}</p>}
            {adjusted.length > 0 && (
              <p className={warning}>Today leaves out {adjusted.join(', ')}: the price was adjusted, which is not a gain or a loss.</p>
            )}
          </Panel>

          <div className="thin-scrollbar overflow-x-auto border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <table className="w-full whitespace-nowrap text-xs">
              <thead className="text-zinc-500 dark:text-zinc-400">
                <tr>
                  {['Symbol', 'Kitta', 'WACC', 'Price', 'Today', 'Worth', 'Profit', ''].map((h, i) => (
                    <th key={h || 'remove'} className={`px-2 py-2 font-medium sm:px-3 ${i ? 'text-right' : 'text-left'} ${PHONE_HIDDEN.has(h) ? 'hidden sm:table-cell' : ''}`}>{h || <span className="sr-only">Sell or remove</span>}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.symbol} className="border-t border-zinc-100 text-zinc-600 dark:border-zinc-800/60 dark:text-zinc-300">
                    <td className="px-2 py-2 sm:px-3">
                      <Link to={`/stocks/${r.symbol}`} className="font-semibold text-zinc-900 hover:underline dark:text-zinc-100">{r.symbol}</Link>
                      <span className="block text-zinc-500 dark:text-zinc-400 sm:hidden">{formatCount(r.qty)} at {r.wacc.toFixed(0)}</span>
                    </td>
                    <td className="hidden px-3 py-2 text-right sm:table-cell">{formatCount(r.qty)}</td>
                    <td className="hidden px-3 py-2 text-right sm:table-cell">{r.wacc.toFixed(2)}</td>
                    <td className="hidden px-3 py-2 text-right sm:table-cell">{formatPrice(r.quote?.price)}</td>
                    <td className={`hidden px-3 py-2 text-right sm:table-cell ${changeClass(r.quote?.change_pct)}`}>{formatDayChange(r.quote?.change_pct)}</td>
                    <td className="px-2 py-2 text-right sm:px-3">
                      {formatMoney(r.value)}
                      <span className={`block sm:hidden ${changeClass(r.quote?.change_pct)}`}>{formatDayChange(r.quote?.change_pct)}</span>
                    </td>
                    <td className={`px-2 py-2 text-right sm:px-3 ${changeClass(r.profit)}`}>{formatMoney(r.profit, { signed: true })}</td>
                    <td className="px-2 py-2 text-right sm:px-3">
                      <div className="flex flex-col items-end gap-2 sm:flex-row sm:justify-end">
                      <button type="button" aria-label={`${t('Sell')} ${r.symbol}`} onClick={() => setSelling(r.symbol)} className="text-xs font-bold text-blue-700 dark:text-blue-400">{t('Sell')}</button>
                      <button type="button" aria-label={`Remove ${r.symbol}`} onClick={() => save(shares.filter((s) => s.symbol !== r.symbol))} className="text-zinc-400 hover:text-rose-500">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {held && <SellForm key={held.symbol} holding={held} price={snapshot?.quotes.find((q) => q.symbol === held.symbol)?.price} onSell={(q, p, l) => recordSale(held, q, p, l)} onCancel={() => setSelling(null)} />}

          <RatesPicker
            rates={rates}
            onChange={setRates}
            compare={pricedCount ? { label: unpriced.length ? `Profit if sold now, without ${unpriced.join(', ')},` : 'Profit if sold now', value: (other) => valueShares(shares, snapshot?.quotes ?? [], other).totals.profit } : undefined}
          />

          {bySector.size > 0 && (
            <Panel title="Where your money is" caption={unpriced.length ? `Share of today's value by sector, without ${unpriced.join(', ')}` : "Share of today's value by sector"}>
              <ul className="space-y-2">
                {[...bySector].sort((a, b) => b[1] - a[1]).map(([sector, value]) => (
                  <li key={sector} className="text-xs">
                    <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                      <span>{sector}</span>
                      <span>{((value / totals.value) * 100).toFixed(1)}%</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div className="h-full rounded-full bg-blue-500" style={{ width: `${(value / totals.value) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
      {extras}
    </>
  )
}
