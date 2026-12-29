import { describe, expect, it } from 'vitest'
import { pageMeta } from './pageMeta'

describe('page titles', () => {
  it('names the stock', () => expect(pageMeta('/stocks/nabil').title).toBe('NABIL share price, dividend and chart | Kitta'))
  it('names the page', () => expect(pageMeta('/calendar').title).toContain('IPO'))
  it('falls back for the rest', () => expect(pageMeta('/login').title).toBe('Kitta'))
})
