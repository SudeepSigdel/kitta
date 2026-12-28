import { formatPercent } from './format'

/** NEPSE's daily band since 20 April 2026. Mirrors app/trading/rules.py. */
export const DAILY_LIMIT_PERCENT = 15

/**
 * A move no ordinary day can produce: the company adjusted its price (bonus or rights shares),
 * it is newly listed, or the figure is wrong. It is not a gain or a loss to show as one.
 */
export const beyondDailyLimit = (changePercent: number | null | undefined) =>
  changePercent != null && Math.abs(changePercent) > DAILY_LIMIT_PERCENT + 0.1

export const formatDayChange = (changePercent: number | null | undefined, digits?: number) =>
  beyondDailyLimit(changePercent)
    ? 'Adjusted'
    : formatPercent(changePercent, digits === undefined ? { signed: true } : { signed: true, digits })
