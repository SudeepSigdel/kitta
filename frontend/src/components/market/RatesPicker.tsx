import { CGT_CHOICES, type CgtRates } from '../../lib/nepseMath'
import { formatMoney } from '../../lib/format'

interface Props {
  rates: CgtRates
  onChange: (rates: CgtRates) => void
  /** What the number on screen would be at other rates, to show how much the choice matters. */
  compare?: { label: string; value: (rates: CgtRates) => number }
}

const field = 'rounded-lg bg-zinc-100 px-2 py-1.5 text-sm text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
const percent = (rate: number) => Math.round(rate * 10000) / 100

export function RatesPicker({ rates, onChange, compare }: Props) {
  const choice = CGT_CHOICES.findIndex((c) => c.short === rates.short && c.long === rates.long)
  const set = (key: keyof CgtRates, text: string) => {
    const value = Number(text) / 100
    if (text !== '' && value >= 0 && value <= 1) onChange({ short: rates.short, long: rates.long, [key]: value })
  }

  return (
    <fieldset className="max-w-prose space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
      <legend className="mb-1 text-sm font-bold text-zinc-900 dark:text-zinc-100">Capital gains tax rate (not confirmed)</legend>
      <p>
        The rate changed in 2026 and we have not read the official notice. The newest is{' '}
        <a
          className="underline underline-offset-2"
          href="https://www.sharesansar.com/newsdetail/capital-gains-tax-rates-reduced-decision-published-in-gazette-2026-09-22"
          target="_blank"
          rel="noreferrer"
        >
          ShareSansar's report
        </a>
        . Check your broker's bill and change it here if it differs. Broker fee tables also disagree slightly.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          Rates
          <select className={field} value={choice} onChange={(e) => CGT_CHOICES[Number(e.target.value)] && onChange(CGT_CHOICES[Number(e.target.value)])}>
            {CGT_CHOICES.map((c, i) => <option key={c.label} value={i}>{c.label}</option>)}
            <option value={-1}>My own</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Up to a year (%)
          <input className={`${field} w-24`} type="number" step="0.25" min="0" max="100" value={percent(rates.short)} onChange={(e) => set('short', e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          Over a year (%)
          <input className={`${field} w-24`} type="number" step="0.25" min="0" max="100" value={percent(rates.long)} onChange={(e) => set('long', e.target.value)} />
        </label>
      </div>
      {compare && (
        <ul>
          {CGT_CHOICES.map((c) => (
            <li key={c.label}>
              {compare.label} at {percent(c.short)}% / {percent(c.long)}%: <b>{formatMoney(compare.value(c))}</b>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  )
}
