/** Company dates, headlines and brokers, refreshed by the server every evening. */
import { api } from './api'

export interface CalendarEvent {
  date: string
  symbol: string
  kind: 'book_close' | 'agm' | 'right_opens' | 'right_closes' | 'ipo_opens' | 'ipo_closes'
  detail: string
  url: string | null
}

export interface Headline {
  date: string
  title: string
  url: string
}

export interface CompanyRecord {
  symbol: string
  /** When each part was last read, so old figures are shown as old. */
  checked: Partial<Record<'dividends' | 'announcements' | 'news' | 'agms' | 'rights' | 'profile', string>>
  dividends?: Array<{ fiscal_year: string; bonus_pct: number | null; cash_pct: number | null; book_close: string | null }>
  announcements?: Headline[]
  news?: Headline[]
  profile?: {
    name: string | null
    listing_date: string | null
    face_value: number | null
    listed_shares: number | null
    public_pct: number | null
    promoter_pct: number | null
  }
}

export interface Broker {
  broker: string
  name: string
  quantity: number
  share: number
}

export interface Brokers {
  session_date: string
  quantity: number
  buyers: Broker[]
  sellers: Broker[]
}

export interface Accumulation {
  symbol: string
  quantity: number
  buyers: Array<{ broker: string; quantity: number; share: number }>
  sellers: Array<{ broker: string; quantity: number; share: number }>
  bought_by_three: number
  sold_by_three: number
}

export const fetchAccumulation = async () =>
  (await api.get<{ sessions: string[]; bought: Accumulation[]; sold: Accumulation[] }>('/api/accumulation')).data
export const fetchAccumulationFor = async (symbol: string) =>
  (await api.get<Accumulation & { sessions: string[] }>(`/api/accumulation/${symbol.split('/').map(encodeURIComponent).join('/')}`)).data

export const EVENT_LABELS: Record<CalendarEvent['kind'], string> = {
  book_close: 'Book closes',
  agm: 'General meeting',
  right_opens: 'Right share opens',
  right_closes: 'Right share closes',
  ipo_opens: 'IPO opens',
  ipo_closes: 'IPO closes',
}

const path = (symbol: string) => symbol.split('/').map(encodeURIComponent).join('/')

export const fetchUpcoming = async () => (await api.get<{ events: CalendarEvent[] }>('/api/events/upcoming')).data.events

export const fetchCompanyRecord = async (symbol: string) =>
  (await api.get<CompanyRecord>(`/api/events/company/${path(symbol)}`)).data

export const fetchBrokers = async (symbol: string) => (await api.get<Brokers>(`/api/brokers/${path(symbol)}`)).data

const DAY = 86_400_000

/** More than three days without a refresh: a nightly run or two has been missed. */
export function isOld(checked: string | undefined, now = Date.now()) {
  return Boolean(checked) && now - Date.parse(`${checked}T00:00:00+05:45`) > 4 * DAY
}

/** Dates for shares the reader holds, and every IPO, within the next `days`. */
export function comingUp(events: CalendarEvent[], held: string[], days: number, now = Date.now()) {
  const mine = new Set(held.map((s) => s.toUpperCase()))
  return events.filter(
    (e) => (mine.has(e.symbol) || e.kind.startsWith('ipo')) && Date.parse(`${e.date}T00:00:00+05:45`) - now <= days * DAY
  )
}
