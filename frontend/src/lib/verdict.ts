import type { SignalGroup, Verdict } from '../types'

export interface VerdictMeta {
  label: string
  group: SignalGroup
  text: string
  bg: string
  border: string
  dot: string
}

// Mirrors the backend's own verdict->color mapping (app/services/signal_service.py get_verdict):
// BUY=green, MODERATE=orange, SELL=red, WEAK_SELL=yellow, HOLD=gray, AVOID=red(muted).
const VERDICT_META: Record<string, VerdictMeta> = {
  BUY: {
    label: 'Leans up',
    group: 'buy',
    text: 'text-emerald-700 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-500/10',
    border: 'border-emerald-200 dark:border-emerald-500/30',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
  },
  MODERATE: {
    label: 'Slightly up',
    group: 'watch',
    text: 'text-amber-700 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-500/10',
    border: 'border-amber-200 dark:border-amber-500/30',
    dot: 'bg-amber-600 dark:bg-amber-400',
  },
  HOLD: {
    label: 'No lean',
    group: 'hold',
    text: 'text-zinc-600 dark:text-zinc-400',
    bg: 'bg-zinc-100 dark:bg-zinc-800/60',
    border: 'border-zinc-200 dark:border-zinc-700',
    dot: 'bg-zinc-500 dark:bg-zinc-500',
  },
  AVOID: {
    label: 'No lean',
    group: 'hold',
    text: 'text-zinc-600 dark:text-zinc-400',
    bg: 'bg-zinc-100 dark:bg-zinc-800/60',
    border: 'border-zinc-200 dark:border-zinc-700',
    dot: 'bg-zinc-500 dark:bg-zinc-500',
  },
  WEAK_SELL: {
    label: 'Slightly down',
    group: 'sell_risk',
    text: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-500/10',
    border: 'border-rose-200 dark:border-rose-500/25',
    dot: 'bg-rose-500 dark:bg-rose-400',
  },
  SELL: {
    label: 'Leans down',
    group: 'sell_risk',
    text: 'text-rose-800 dark:text-rose-300',
    bg: 'bg-rose-100 dark:bg-rose-500/20',
    border: 'border-rose-300 dark:border-rose-500/40',
    dot: 'bg-rose-700 dark:bg-rose-400',
  },
}

const FALLBACK_META: VerdictMeta = {
  label: 'Unrated',
  group: 'hold',
  text: 'text-zinc-500 dark:text-zinc-400',
  bg: 'bg-zinc-100 dark:bg-zinc-800/60',
  border: 'border-zinc-200 dark:border-zinc-700',
  dot: 'bg-zinc-400',
}

export function getVerdictMeta(verdict: string | null | undefined): VerdictMeta {
  if (!verdict) return FALLBACK_META
  return VERDICT_META[verdict] ?? FALLBACK_META
}

export function verdictGroup(verdict: string | null | undefined): SignalGroup {
  return getVerdictMeta(verdict).group
}

export const FILTER_TABS: Array<{ value: 'all' | SignalGroup | 'watchlist'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'buy', label: 'Leans up' },
  { value: 'watch', label: 'Slightly up' },
  { value: 'hold', label: 'No lean' },
  { value: 'sell_risk', label: 'Leans down' },
  { value: 'watchlist', label: 'Watchlist' },
]

export type RsiZone = 'oversold' | 'overbought' | 'neutral'

export function rsiZone(rsi: number | null | undefined): RsiZone {
  if (rsi === null || rsi === undefined) return 'neutral'
  if (rsi < 30) return 'oversold'
  if (rsi > 70) return 'overbought'
  return 'neutral'
}

export type VolumeState = 'high' | 'low' | 'normal' | 'unknown'

export function volumeState(ratio: number | null | undefined): VolumeState {
  if (ratio === null || ratio === undefined) return 'unknown'
  if (ratio > 2) return 'high'
  if (ratio < 0.5) return 'low'
  return 'normal'
}

export const VOLUME_STATE_LABEL: Record<VolumeState, string> = {
  high: 'High volume',
  low: 'Low volume',
  normal: 'Normal',
  unknown: '—',
}

// Verdict as an implied direction, used to disambiguate confidence trend arrows.
export function verdictLabel(verdict: string | null | undefined): string {
  return getVerdictMeta(verdict).label
}

export const VERDICT_TYPES: Verdict[] = ['BUY', 'MODERATE', 'HOLD', 'WEAK_SELL', 'SELL', 'AVOID']

// What the score says, never what to do about it.
const VERDICT_SUMMARY: Record<string, string> = {
  BUY: 'The model leans up.',
  MODERATE: 'The model leans slightly up.',
  HOLD: 'The model does not lean either way.',
  AVOID: 'The model does not lean either way.',
  WEAK_SELL: 'The model leans slightly down.',
  SELL: 'The model leans down.',
}

export function verdictSummary(verdict: string | null | undefined): string {
  if (!verdict) return 'Not enough data for a model reading.'
  return VERDICT_SUMMARY[verdict] ?? 'The model does not lean either way.'
}
