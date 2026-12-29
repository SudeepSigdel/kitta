import { afterEach, describe, expect, it, vi } from 'vitest'
import source from '../../public/runners/alerts.js?raw'

/** The background script, run with stand-ins for what the phone provides. */
function phone(quotes: unknown[], events: unknown[]) {
  const store = new Map<string, string>()
  const notes: Array<{ title: string }> = []
  const handlers: Record<string, (resolve: () => void, reject: (e: unknown) => void, args?: unknown) => void> = {}
  new Function('addEventListener', 'CapacitorKV', 'CapacitorNotifications', 'fetch', source)(
    (name: string, handler: (typeof handlers)[string]) => (handlers[name] = handler),
    { get: (k: string) => ({ value: store.get(k) ?? '' }), set: (k: string, v: string) => store.set(k, v) },
    { schedule: (list: Array<{ title: string }>) => notes.push(...list) },
    async (url: string) => ({ ok: true, json: async () => (url.includes('quotes') ? { quotes } : { events }) })
  )
  const send = (name: string, args?: unknown) => new Promise<void>((resolve, reject) => handlers[name](resolve, reject, args))
  return { send, titles: () => notes.map((n) => n.title) }
}

// 10:00 in Nepal on 30 December 2026.
const MORNING = Date.parse('2026-12-30T04:15:00Z')
const events = [
  { kind: 'book_close', symbol: 'NABIL', date: '2027-01-01', detail: '' },
  { kind: 'book_close', symbol: 'OTHER', date: '2027-01-01', detail: '' },
  { kind: 'ipo_opens', symbol: 'KPL', date: '2026-12-31', detail: '' },
  { kind: 'ipo_closes', symbol: 'KPL', date: '2027-01-06', detail: '' },
]

describe('background checks', () => {
  afterEach(() => vi.useRealTimers())

  it('tells a price alert once', async () => {
    const app = phone([{ symbol: 'NABIL', price: 556 }], [])
    await app.send('sync', { alerts: [{ symbol: 'NABIL', direction: 'above', price: 500 }] })
    await app.send('check')
    await app.send('check')
    expect(app.titles()).toEqual(['NABIL is at 556'])
  })

  it('reminds once, of IPOs and of dates for your own shares', async () => {
    vi.useFakeTimers({ now: MORNING })
    const app = phone([], events)
    await app.send('reminders', { on: true, symbols: ['NABIL'] })
    await app.send('check')
    await app.send('check')
    expect(app.titles()).toEqual(['NABIL: Book closes in 2 days', 'KPL: IPO opens tomorrow'])
  })

  it('stays quiet at night and when not asked', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-29T21:00:00Z') })
    const app = phone([], events)
    await app.send('reminders', { on: true, symbols: ['NABIL'] })
    await app.send('check')
    vi.setSystemTime(MORNING)
    await app.send('reminders', { on: false, symbols: ['NABIL'] })
    await app.send('check')
    expect(app.titles()).toEqual([])
  })
})
