/** What the chart workspace offers, and what it remembers between visits. */
import { registerOverlay } from 'klinecharts'

export const TIMEFRAMES = [
  { value: '1m', label: '1m', period: { type: 'minute', span: 1 } },
  { value: '5m', label: '5m', period: { type: 'minute', span: 5 } },
  { value: '15m', label: '15m', period: { type: 'minute', span: 15 } },
  { value: '1h', label: '1h', period: { type: 'hour', span: 1 } },
  { value: '1D', label: '1D', period: { type: 'day', span: 1 } },
  { value: '1W', label: '1W', period: { type: 'week', span: 1 } },
  { value: '1M', label: '1M', period: { type: 'month', span: 1 } },
] as const
export type Timeframe = (typeof TIMEFRAMES)[number]['value']

export const CHART_TYPES = [
  { value: 'candle_solid', label: 'Candles' },
  { value: 'candle_up_stroke', label: 'Hollow' },
  { value: 'ohlc', label: 'Bars' },
  { value: 'area', label: 'Line' },
] as const
export type ChartType = (typeof CHART_TYPES)[number]['value']

export const INDICATORS = [
  { name: 'MA', label: 'Moving average', params: [20, 50, 200], overlay: true, hint: 'The average close over the last N days, to smooth out noise.' },
  { name: 'EMA', label: 'Exponential average', params: [12, 26, 50], overlay: true, hint: 'Like the moving average, but recent days count more.' },
  { name: 'BOLL', label: 'Bollinger bands', params: [20, 2], overlay: true, hint: 'A band around the average that widens when the price swings more.' },
  { name: 'SAR', label: 'Parabolic SAR', params: [2, 2, 20], overlay: true },
  { name: 'BBI', label: 'Bull and bear index', params: [3, 6, 12, 24], overlay: true },
  { name: 'VOL', label: 'Volume', params: [5, 10, 20], overlay: false, hint: 'How many shares traded.' },
  { name: 'MACD', label: 'MACD', params: [12, 26, 9], overlay: false, hint: 'The gap between a fast and a slow average, showing whether momentum is building or fading.' },
  { name: 'RSI', label: 'Relative strength (RSI)', params: [14], overlay: false, hint: '0 to 100. Under 30 is usually called oversold, over 70 overbought; the screener uses a looser 35. Not a forecast.' },
  { name: 'KDJ', label: 'Stochastic (KDJ)', params: [9, 3, 3], overlay: false },
  { name: 'CCI', label: 'Commodity channel', params: [20], overlay: false },
  { name: 'DMI', label: 'Directional movement', params: [14, 6], overlay: false },
  { name: 'OBV', label: 'On-balance volume', params: [30], overlay: false },
  { name: 'ROC', label: 'Rate of change', params: [12, 6], overlay: false },
  { name: 'MTM', label: 'Momentum', params: [12, 6], overlay: false },
  { name: 'WR', label: 'Williams %R', params: [14], overlay: false },
  { name: 'BIAS', label: 'Bias from average', params: [6, 12, 24], overlay: false },
  { name: 'TRIX', label: 'TRIX', params: [12, 9], overlay: false },
  { name: 'VR', label: 'Volume ratio', params: [26, 6], overlay: false },
  { name: 'PSY', label: 'Psychological line', params: [12, 6], overlay: false },
  { name: 'AO', label: 'Awesome oscillator', params: [5, 34], overlay: false },
  { name: 'EMV', label: 'Ease of movement', params: [14, 9], overlay: false },
]

export const DRAWINGS = [
  { name: 'segment', label: 'Trend line' },
  { name: 'rayLine', label: 'Ray' },
  { name: 'straightLine', label: 'Extended line' },
  { name: 'horizontalStraightLine', label: 'Horizontal line' },
  { name: 'priceLine', label: 'Price mark' },
  { name: 'verticalStraightLine', label: 'Vertical line' },
  { name: 'parallelStraightLine', label: 'Parallel channel' },
  { name: 'fibonacciLine', label: 'Fibonacci levels' },
  { name: 'rectangle', label: 'Box' },
  { name: 'measure', label: 'Measure move' },
  { name: 'brush', label: 'Freehand sketch' },
  { name: 'simpleAnnotation', label: 'Note' },
]

export interface Settings {
  timeframe: Timeframe
  type: ChartType
  indicators: Record<string, number[]>
  logScale: boolean
  adjusted: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  timeframe: '1D',
  type: 'candle_solid',
  indicators: { MA: [20, 50], VOL: [20] },
  logScale: false,
  adjusted: true,
}

/** Ready-made tool sets: one tap, then change anything. */
export const PRESETS: Array<{ name: string; indicators: Settings['indicators'] }> = [
  { name: 'Clean', indicators: { VOL: [20] } },
  { name: 'Trend', indicators: { MA: [20, 50, 200], VOL: [20], MACD: [12, 26, 9] } },
  { name: 'Momentum', indicators: { EMA: [12, 26], RSI: [14], KDJ: [9, 3, 3] } },
  { name: 'Volatility', indicators: { BOLL: [20, 2], VOL: [20], CCI: [20] } },
]

export interface SavedDrawing {
  name: string
  points: Array<{ timestamp?: number; value?: number }>
  text?: string
}

export interface SavedSetup {
  name: string
  indicators: Settings['indicators']
  type: ChartType
}

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private window or full storage: the chart still works, it just forgets.
  }
}

const SHADE = 'rgba(255, 90, 31, 0.12)'
const INK = '#ff5a1f'

registerOverlay({
  name: 'rectangle',
  totalStep: 3,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
  createPointFigures: ({ coordinates: [a, b] }) =>
    b
      ? {
          type: 'rect',
          attrs: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) },
          styles: { style: 'stroke_fill', color: SHADE, borderColor: INK },
        }
      : [],
})

registerOverlay({
  name: 'measure',
  totalStep: 3,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
  createPointFigures: ({ coordinates: [a, b], overlay }) => {
    const from = overlay.points[0]?.value
    const to = overlay.points[1]?.value
    if (!b || !from || to === undefined) return []
    const change = to - from
    const text = `${change >= 0 ? '+' : ''}${change.toFixed(1)} (${((change / from) * 100).toFixed(2)}%)`
    return [
      {
        type: 'rect',
        attrs: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) },
        styles: { color: change >= 0 ? 'rgba(12, 157, 97, 0.15)' : 'rgba(229, 55, 75, 0.15)' },
      },
      { type: 'line', attrs: { coordinates: [a, b] }, styles: { color: INK } },
      { type: 'text', attrs: { x: b.x, y: b.y, text, align: 'left', baseline: 'bottom' } },
    ]
  },
})
