import { useState } from 'react'
import { GLOSSARY } from '../../lib/glossary'

/** A label that explains itself when tapped. The meaning opens in place, so it cannot run off a phone screen. */
export function Term({ name, label = name }: { name: string; label?: string }) {
  const [open, setOpen] = useState(false)
  const meaning = GLOSSARY[name]
  if (!meaning) return <>{label}</>

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="text-left underline decoration-dotted underline-offset-4"
      >
        {label}
      </button>
      {open && <span className="mt-1 block max-w-xs text-xs font-normal text-zinc-700 dark:text-zinc-300">{meaning}</span>}
    </>
  )
}
