import { formatPercent } from '../../lib/format'

export const pillTone = (value: number | null | undefined) =>
  !value
    ? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
    : value > 0
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
      : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'

export function ChangePill({ value, digits = 1 }: { value: number | null | undefined; digits?: number }) {
  return (
    <span className={`inline-block min-w-[4.5rem] rounded-full px-2.5 py-0.5 text-center text-sm font-bold ${pillTone(value)}`}>
      {formatPercent(value, { signed: true, digits })}
    </span>
  )
}
