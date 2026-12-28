import type { ReactNode } from 'react'
import { Term } from '../ui/Term'

export function Panel({ title, caption, action, children }: { title?: string; caption?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0">
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h2 className="text-xl font-extrabold tracking-tight text-zinc-900 dark:text-white">{title}</h2>}
            {caption && <p className="text-xs text-zinc-500 dark:text-zinc-400">{caption}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, note, valueClass }: { label: string; value: string; note?: string; valueClass?: string }) {
  return (
    <div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400"><Term name={label} /></p>
      <p className={`mt-0.5 text-2xl font-extrabold tracking-tight ${valueClass ?? 'text-zinc-900 dark:text-zinc-50'}`}>{value}</p>
      {note && <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{note}</p>}
    </div>
  )
}

export function Segmented<T extends string | number>({ options, value, onChange }: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="flex gap-0.5 rounded-full bg-zinc-100 p-0.5 dark:bg-zinc-900">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
            value === option.value
              ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
              : 'text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
