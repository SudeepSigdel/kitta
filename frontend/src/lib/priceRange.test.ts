import { describe, expect, it } from 'vitest'
import { rangeIsCurrent } from './priceRange'

describe('typical range freshness', () => {
  it('shows for the latest session or one just behind it', () => {
    expect(rangeIsCurrent('2026-12-28', '2026-12-28')).toBe(true)
    expect(rangeIsCurrent('2026-12-23', '2026-12-28')).toBe(true)
  })
  it('hides when old, or when the session is unknown', () => {
    expect(rangeIsCurrent('2026-09-29', '2026-12-28')).toBe(false)
    expect(rangeIsCurrent('2026-12-28', null)).toBe(false)
  })
})
