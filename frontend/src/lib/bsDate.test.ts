import { describe, expect, it } from 'vitest'
import { bsDate } from './bsDate'

describe('Nepali dates', () => {
  it('knows the Nepali new year of 2083', () => expect(bsDate('2026-04-14')).toBe('1 Baisakh 2083'))
  it('knows the day before it', () => expect(bsDate('2026-04-13')).toBe('30 Chaitra 2082'))
  it('says nothing rather than guess', () => expect([bsDate(null), bsDate('soon'), bsDate('1800-01-01')]).toEqual(['', '', '']))
})
