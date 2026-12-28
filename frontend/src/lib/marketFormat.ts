/** Large rupee amounts in the units Nepali investors use: arba, crore, lakh. */
export function formatCompactMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  if (value >= 1e9) return `Rs ${(value / 1e9).toFixed(2)} arba`
  if (value >= 1e7) return `Rs ${(value / 1e7).toFixed(2)} cr`
  if (value >= 1e5) return `Rs ${(value / 1e5).toFixed(2)} lakh`
  return `Rs ${Math.round(value).toLocaleString('en-IN')}`
}

export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return Math.round(value).toLocaleString('en-IN')
}

export function changeClass(value: number | null | undefined): string {
  if (!value) return 'text-zinc-500 dark:text-zinc-400'
  return value > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
}
