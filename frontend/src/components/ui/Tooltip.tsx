import { Info } from 'lucide-react'
import { useState, type ReactNode } from 'react'

export function Tooltip({ label, children }: { label: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="inline-flex items-center text-zinc-500 hover:text-zinc-600 dark:text-zinc-400 dark:hover:text-zinc-300"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        aria-label={label}
      >
        {children ?? <Info className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute top-full left-1/2 z-40 mt-1.5 w-56 -translate-x-1/2 rounded-md border border-zinc-200 bg-white p-2 text-xs leading-relaxed text-zinc-600 shadow-lg dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
        >
          {label}
        </span>
      )}
    </span>
  )
}
