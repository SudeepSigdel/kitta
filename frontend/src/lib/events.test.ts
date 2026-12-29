import { describe, expect, it } from 'vitest'
import { comingUp, isOld, type CalendarEvent } from './events'

const event = (symbol: string, date: string, kind: CalendarEvent['kind'] = 'book_close'): CalendarEvent => ({
  symbol, date, kind, detail: '', url: null,
})
const now = Date.parse('2026-12-29T10:00:00+05:45')

describe('coming up', () => {
  it('keeps held shares and every IPO inside the window', () => {
    const events = [event('NABIL', '2027-01-05'), event('API', '2027-01-05'), event('KPL', '2027-01-01', 'ipo_opens'), event('NABIL', '2027-03-01')]
    expect(comingUp(events, ['nabil'], 30, now).map((e) => e.symbol)).toEqual(['NABIL', 'KPL'])
  })
  it('calls figures old only after missed nights', () => {
    expect(isOld('2026-12-28', now)).toBe(false)
    expect(isOld('2026-12-20', now)).toBe(true)
    expect(isOld(undefined, now)).toBe(false)
  })
})
