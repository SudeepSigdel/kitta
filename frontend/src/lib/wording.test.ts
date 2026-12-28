import { describe, expect, it } from 'vitest'
import { formatScore } from './format'
import { FILTER_TABS, VERDICT_TYPES, verdictLabel, verdictSummary } from './verdict'

const ADVICE = /\b(buy|sell|hold on|should|recommend|opportunity|confidence)\b/i

describe('nothing the model says reads as advice', () => {
  it.each(VERDICT_TYPES)('%s', (code) => {
    expect(verdictLabel(code)).not.toBe('Unrated')
    expect(verdictLabel(code)).not.toMatch(ADVICE)
    expect(verdictSummary(code)).not.toMatch(ADVICE)
  })
  it('does not invent a lean for a code it does not know', () => {
    expect(verdictSummary('Moderate buy signal')).toBe('No model reading is available.')
  })
  it('filter tabs', () => {
    for (const tab of FILTER_TABS) expect(tab.label).not.toMatch(ADVICE)
  })
  it('shows scores as words, never percentages', () => {
    expect([formatScore(0.72), formatScore(0.5), formatScore(0.2), formatScore(null)]).toEqual(['High', 'Middle', 'Low', '—'])
  })
})
