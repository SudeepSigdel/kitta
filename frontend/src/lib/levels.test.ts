import { describe, expect, it } from 'vitest'
import { pivotLevels } from './levels'

describe('pivot points', () => {
  it('places two levels either side', () => {
    expect(pivotLevels(110, 90, 100)).toEqual({ resistance: [110, 120], pivot: 100, support: [90, 80] })
  })
})
