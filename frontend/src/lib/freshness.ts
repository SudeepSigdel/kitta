import type { DataStatus } from './marketApi'
import { formatDate } from './format'

export interface Notice {
  tone: 'warning' | 'quiet'
  text: string
}

/**
 * What to tell the reader about how current prices are. The server's calendar does not know
 * public holidays, so a gap it tolerates is worded as a possibility, not a fault.
 */
export function freshness(status: DataStatus | null, failed: boolean): Notice | null {
  if (failed) return { tone: 'warning', text: 'Could not check whether these prices are current.' }
  if (!status) return null
  const { price_session: have, expected_session: expected } = status
  if (!have) return { tone: 'warning', text: 'The server has no current prices.' }
  if (status.problems.includes('market prices are not updating')) {
    return { tone: 'warning', text: `Prices are out of date. These are from ${formatDate(have)}.` }
  }
  if (expected && have < expected) {
    return {
      tone: 'quiet',
      text: `Prices are from ${formatDate(have)}. Either the market has not traded since, such as on a holiday, or the update is late.`,
    }
  }
  return null
}
