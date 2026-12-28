import { useState, type ReactNode } from 'react'
import { RatesPicker } from '../components/market/RatesPicker'
import { useCgtRates } from '../hooks/useCgtRates'
import { Panel, Stat } from '../components/market/Panel'
import { formatMoney } from '../lib/format'
import { adjustedPrice, breakEven, buyCost, dividend, sellProceeds } from '../lib/nepseMath'

const inputClass =
  'mt-0.5 w-full rounded-lg border border-transparent bg-zinc-100 px-2 py-1.5 text-sm text-zinc-900 outline-none focus:border-blue-400 dark:bg-zinc-800 dark:text-zinc-100'

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="text-xs text-zinc-500 dark:text-zinc-400">
      {label}
      <input type="number" min="0" inputMode="decimal" className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

const Fields = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{children}</div>
const Results = ({ children }: { children: ReactNode }) => <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">{children}</div>

function TradeCalculator() {
  const [qty, setQty] = useState('100')
  const [buy, setBuy] = useState('500')
  const [sell, setSell] = useState('550')
  const [longTerm, setLongTerm] = useState(false)
  const [rates, setRates] = useCgtRates()
  const q = Number(qty)
  const ready = q > 0 && Number(buy) > 0
  const bought = ready ? buyCost(Number(buy), q) : null
  const sold = bought && Number(sell) > 0 ? sellProceeds(Number(sell), q, bought.wacc, longTerm, rates) : null

  return (
    <Panel title="Buy and sell" caption="Broker commission, SEBON fee, DP charge and capital gains tax">
      <Fields>
        <Field label="Shares" value={qty} onChange={setQty} />
        <Field label="Buy price" value={buy} onChange={setBuy} />
        <Field label="Sell price" value={sell} onChange={setSell} />
        <label className="flex items-end gap-2 pb-2 text-xs text-zinc-500 dark:text-zinc-400">
          <input type="checkbox" checked={longTerm} onChange={(e) => setLongTerm(e.target.checked)} />
          Held more than 365 days
        </label>
      </Fields>
      {bought && (
        <Results>
          <Stat label="You pay" value={formatMoney(bought.total)} note={`Cost per share ${bought.wacc.toFixed(2)}`} />
          <Stat label="Break-even price" value={formatMoney(breakEven(q, bought.wacc, rates))} />
          {sold && <Stat label="You receive" value={formatMoney(sold.received)} note={`Tax ${formatMoney(sold.tax)}`} />}
          {sold && (
            <Stat
              label="Profit"
              value={formatMoney(sold.profit, { signed: true })}
              valueClass={sold.profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}
              note={`${((sold.profit / bought.total) * 100).toFixed(2)}%`}
            />
          )}
        </Results>
      )}
      <div className="mt-4">
        <RatesPicker
          rates={rates}
          onChange={setRates}
          compare={bought && sold ? { label: 'You receive', value: (other) => sellProceeds(Number(sell), q, bought.wacc, longTerm, other).received } : undefined}
        />
      </div>
    </Panel>
  )
}

function AverageCost() {
  const [lots, setLots] = useState([{ qty: '100', price: '500' }, { qty: '50', price: '420' }])
  const bought = lots.filter((l) => Number(l.qty) > 0 && Number(l.price) > 0).map((l) => ({ qty: Number(l.qty), ...buyCost(Number(l.price), Number(l.qty)) }))
  const qty = bought.reduce((n, l) => n + l.qty, 0)
  const total = bought.reduce((n, l) => n + l.total, 0)
  const edit = (i: number, key: 'qty' | 'price', value: string) =>
    setLots((all) => all.map((l, j) => (j === i ? { ...l, [key]: value } : l)))

  return (
    <Panel title="Average cost (WACC)" caption="Weighted cost per share across purchases, fees included">
      <div className="space-y-2">
        {lots.map((lot, i) => (
          <Fields key={i}>
            <Field label={`Purchase ${i + 1}: shares`} value={lot.qty} onChange={(v) => edit(i, 'qty', v)} />
            <Field label="Price" value={lot.price} onChange={(v) => edit(i, 'price', v)} />
          </Fields>
        ))}
      </div>
      <button type="button" onClick={() => setLots((all) => [...all, { qty: '', price: '' }])} className="mt-2 text-xs font-medium text-blue-700 dark:text-blue-400">
        Add a purchase
      </button>
      {qty > 0 && (
        <Results>
          <Stat label="Shares held" value={String(qty)} />
          <Stat label="Total cost" value={formatMoney(total)} />
          <Stat label="Average cost" value={formatMoney(total / qty)} />
          <Stat label="Break-even price" value={formatMoney(breakEven(qty, total / qty))} />
        </Results>
      )}
    </Panel>
  )
}

function CorporateActions() {
  const [price, setPrice] = useState('500')
  const [bonus, setBonus] = useState('10')
  const [right, setRight] = useState('0')
  const [qty, setQty] = useState('100')
  const [cash, setCash] = useState('0.53')
  const adjusted = adjustedPrice(Number(price), Number(bonus) / 100, Number(right) / 100)
  const paid = dividend(Number(qty), Number(bonus), Number(cash))

  return (
    <Panel title="Bonus, right and cash dividend" caption="Price after book close, and what you actually receive">
      <Fields>
        <Field label="Price before book close" value={price} onChange={setPrice} />
        <Field label="Bonus %" value={bonus} onChange={setBonus} />
        <Field label="Right %" value={right} onChange={setRight} />
        <Field label="Cash dividend %" value={cash} onChange={setCash} />
        <Field label="Shares you hold" value={qty} onChange={setQty} />
      </Fields>
      {Number(price) > 0 && (
        <Results>
          <Stat label="Adjusted price" value={formatMoney(adjusted)} />
          <Stat label="Bonus shares" value={paid.bonusShares.toFixed(2)} />
          <Stat label="Dividend tax (5%)" value={formatMoney(paid.tax)} />
          <Stat label="Net cash" value={formatMoney(paid.netCash, { signed: true })} note={paid.netCash < 0 ? 'Tax you must pay in' : undefined} />
        </Results>
      )}
    </Panel>
  )
}

export function ToolsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Calculators</h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
          Check a trade before you place it. Rates can change, so confirm against your broker's statement.
        </p>
      </div>
      <TradeCalculator />
      <AverageCost />
      <CorporateActions />
    </div>
  )
}
