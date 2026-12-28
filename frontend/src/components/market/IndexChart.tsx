import { useState } from 'react'
import { formatDate } from '../../lib/format'
import { Segmented } from './Panel'

const RANGES = [
  { value: 22, label: '1M' },
  { value: 66, label: '3M' },
  { value: 250, label: '1Y' },
]

/** The index as one plain line: the shape of the last few months. */
export function IndexChart({ bars }: { bars: Array<{ t: string | number; c: number }> }) {
  const [sessions, setSessions] = useState(66)
  const shown = bars.slice(-sessions)
  if (shown.length < 2) return <div className="h-40 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900" />

  const low = Math.min(...shown.map((b) => b.c))
  const span = Math.max(...shown.map((b) => b.c)) - low || 1
  const points = shown
    .map((b, i) => `${(i / (shown.length - 1)) * 1000},${96 - ((b.c - low) / span) * 92}`)
    .join(' ')

  return (
    <figure>
      <svg
        role="img"
        aria-label={`NEPSE index from ${Math.round(shown[0].c)} to ${Math.round(shown[shown.length - 1].c)} over ${shown.length} sessions`}
        viewBox="0 0 1000 100"
        preserveAspectRatio="none"
        className="block h-40 w-full sm:h-52"
      >
        <polyline
          points={points}
          fill="none"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="stroke-zinc-900 dark:stroke-white"
        />
      </svg>
      <figcaption className="mt-2 flex items-center justify-between gap-3">
        <span className="text-xs text-zinc-500">Since {formatDate(String(shown[0].t))}</span>
        <Segmented options={RANGES} value={sessions} onChange={setSessions} />
      </figcaption>
    </figure>
  )
}
