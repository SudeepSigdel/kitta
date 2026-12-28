import { early } from './early'
import { api } from './api'

export interface MarketMeta {
  session_date: string
  fetched_at: string | null
  stale: boolean
  market_open: boolean
  source: 'nepse' | 'merolagani'
}

export interface MarketQuote {
  symbol: string
  price: number
  change: number | null
  change_pct: number | null
  open: number | null
  high: number | null
  low: number | null
  volume: number | null
  turnover: number | null
  sector: string | null
}

export interface Bar {
  t: string
  o: number | null
  h: number | null
  l: number | null
  c: number
  v: number | null
}

export interface MarketOverview extends MarketMeta {
  totals: {
    turnover: number | null
    volume: number | null
    transactions: number | null
    securities_traded: number | null
    market_cap: number | null
    float_market_cap: number | null
  }
  breadth: { advancers: number; decliners: number; unchanged: number }
  sectors: Array<{ sector: string; turnover: number | null; volume: number | null }>
  brokers: Array<{ broker: string; name: string; bought: number | null; sold: number | null; total: number | null }>
  index: Bar[]
  sub_indices: Array<{ index: string; value: number | null; change_pct: number | null }>
}

export interface Fundamentals {
  sector: string | null
  shares_outstanding: number | null
  week52_high: number | null
  week52_low: number | null
  avg_120d: number | null
  avg_180d: number | null
  year_yield_pct: number | null
  bonus_pct?: number | null
  bonus_period?: string | null
  eps: number | null
  eps_period: string | null
  pe: number | null
  book_value: number | null
  pbv: number | null
  dividend_pct: number | null
  dividend_period: string | null
  dividends?: Array<{ fiscal_year: string; percent: number | null }>
}

export interface Company {
  symbol: string
  quote: MarketQuote | null
  session_date: string | null
  fundamentals: Fundamentals | null
}

export interface ScreenerRow extends MarketQuote {
  eps: number | null
  pe: number | null
  book_value: number | null
  pbv: number | null
  dividend_pct: number | null
  market_cap: number | null
  week52_high: number | null
  week52_low: number | null
  week52_position: number | null
  technical_date?: string
  rsi?: number | null
  return_1w?: number | null
  return_1m?: number | null
  return_3m?: number | null
  return_1y?: number | null
  vs_sma20?: number | null
  vs_sma50?: number | null
  vs_sma200?: number | null
  volume_ratio?: number | null
}

export interface ScreenerResponse extends MarketMeta {
  has_fundamentals: boolean
  rows: ScreenerRow[]
}

// Symbols such as debentures can contain "/", which the API accepts as part of the path.
const path = (symbol: string) => symbol.split('/').map(encodeURIComponent).join('/')

export const fetchOverview = () =>
  early('/api/market/overview', async () => (await api.get<MarketOverview>('/api/market/overview')).data)

export const fetchQuotes = async () =>
  (await api.get<MarketMeta & { quotes: MarketQuote[] }>('/api/market/quotes')).data

export const fetchHistory = async (symbol: string, days: number) =>
  (await api.get<{ symbol: string; bars: Bar[] }>(`/api/market/history/${path(symbol)}`, { params: { days } })).data

export const fetchCompany = (symbol: string) =>
  early(`/api/companies/${path(symbol)}`, async () => (await api.get<Company>(`/api/companies/${path(symbol)}`)).data)

export const fetchScreener = async () => (await api.get<ScreenerResponse>('/api/screener')).data

export interface Candles {
  symbol: string
  timeframe: string
  /** [epoch ms, open, high, low, close, volume], oldest first. */
  bars: number[][]
  source: string
}

export const fetchCandles = async (symbol: string, tf: string, limit: number, adjusted: boolean, before: number | null) =>
  (await api.get<Candles>(`/api/chart/${path(symbol)}`, { params: { tf, limit, adjusted, ...(before && { before }) } })).data

export interface DataStatus {
  healthy: boolean
  problems: string[]
  expected_session: string | null
  price_session: string | null
}

/** The server answers 503 when it is behind, with the same body. */
export const fetchStatus = async () =>
  (await api.get<DataStatus>('/api/status', { validateStatus: (code) => code === 200 || code === 503 })).data

export interface PriceRange {
  symbol: string
  as_of: string
  days: number
  close: number
  low: number
  high: number
}

export const fetchRange = async (symbol: string) => (await api.get<PriceRange>(`/api/range/${encodeURIComponent(symbol)}`)).data
