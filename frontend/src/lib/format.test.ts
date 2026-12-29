import { describe, expect, it } from 'vitest'
import { localDate } from './format'

describe('local date', () => {
  it('is the day on the reader’s own clock', () => expect(localDate(new Date(2027, 0, 5, 0, 30))).toBe('2027-01-05'))
})
