import { useState, type FormEvent } from 'react'
import type { OwnedShare } from '../../lib/meroshare'

const field = 'w-28 rounded-lg bg-zinc-100 px-2 py-1.5 text-sm text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
const label = 'flex flex-col gap-1 text-xs text-zinc-600 dark:text-zinc-400'

interface Props {
  holding: OwnedShare
  price: number | undefined
  onSell: (qty: number, price: number, longTerm: boolean) => void
  onCancel: () => void
}

export function SellForm({ holding, price, onSell, onCancel }: Props) {
  const [qty, setQty] = useState(String(holding.qty))
  const [at, setAt] = useState(price ? String(price) : '')
  const [longTerm, setLongTerm] = useState(false)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSell(Number(qty), Number(at), longTerm)
  }

  return (
    <form onSubmit={submit} aria-label={`Record a sale of ${holding.symbol}`} className="flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <p className="w-full text-sm font-bold text-zinc-900 dark:text-white">Sold {holding.symbol}</p>
      <label className={label}>
        Kitta sold
        <input type="number" min="1" max={holding.qty} required value={qty} onChange={(e) => setQty(e.target.value)} className={field} />
      </label>
      <label className={label}>
        Price each
        <input type="number" min="0.1" step="any" required value={at} onChange={(e) => setAt(e.target.value)} className={field} />
      </label>
      <label className="flex items-center gap-1.5 py-1.5 text-xs text-zinc-700 dark:text-zinc-300">
        <input type="checkbox" checked={longTerm} onChange={(e) => setLongTerm(e.target.checked)} /> Held over a year
      </label>
      <button type="submit" className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-bold text-white dark:bg-white dark:text-zinc-900">Record sale</button>
      <button type="button" onClick={onCancel} className="px-2 py-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-400">Cancel</button>
    </form>
  )
}
