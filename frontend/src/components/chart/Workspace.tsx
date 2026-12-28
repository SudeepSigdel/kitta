import { dispose, init, type Chart, type KLineData, type OverlayMode } from 'klinecharts'
import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react'
import { INDICATORS, TIMEFRAMES, read, write, type SavedDrawing, type Settings } from '../../lib/chartSetup'
import { fetchCandles } from '../../lib/marketApi'

const PAGE = 1500
const REFRESH_MS = 20_000
const GROUP = 'mine'

export interface WorkspaceHandle {
  draw: (name: string, text?: string) => void
  undo: () => void
  clear: () => void
  picture: () => string | undefined
  /** Fit this many candles of a timeframe on screen, ending at the latest. */
  show: (candles: number, timeframe: string) => void
}

interface Props {
  symbol: string
  settings: Settings
  dark: boolean
  magnet: boolean
  onEmpty: (empty: boolean) => void
}

const toBar = ([timestamp, open, high, low, close, volume]: number[]): KLineData => ({
  timestamp, open, high, low, close, volume: volume ?? 0,
})

/** The candle chart with its indicators and the user's own drawings, kept per symbol. */
export const Workspace = forwardRef<WorkspaceHandle, Props>(function Workspace(
  { symbol, settings, dark, magnet, onEmpty },
  ref
) {
  const box = useRef<HTMLDivElement>(null)
  const chart = useRef<Chart | null>(null)
  const { timeframe, adjusted } = settings
  const storageKey = `chart-drawings:${symbol}:${adjusted ? 'adj' : 'raw'}`
  const mode: OverlayMode = magnet ? 'weak_magnet' : 'normal'

  // A span asked for before its timeframe has loaded.
  const wanted = useRef<number | null>(null)
  const fit = (candles: number) => {
    const instance = chart.current
    const width = instance?.getSize('candle_pane', 'main')?.width
    if (!instance || !width) return
    // The library draws candles between 1 and 50 pixels apart.
    instance.setBarSpace(Math.min(50, Math.max(1, width / candles)))
    instance.setOffsetRightDistance(8)
    instance.scrollToRealTime()
  }

  const persist = () => {
    const drawings: SavedDrawing[] = (chart.current?.getOverlays({ groupId: GROUP }) ?? []).map((o) => ({
      name: o.name,
      points: o.points.map((p) => ({ timestamp: p.timestamp, value: p.value })),
      text: typeof o.extendData === 'string' ? o.extendData : undefined,
    }))
    write(storageKey, drawings)
  }

  const add = (name: string, points?: SavedDrawing['points'], text?: string) =>
    chart.current?.createOverlay({
      name,
      groupId: GROUP,
      mode,
      ...(points && { points }),
      ...(text && { extendData: text }),
      onDrawEnd: () => {
        // The finished overlay is only listed after this callback returns.
        setTimeout(persist)
      },
      onPressedMoveEnd: () => persist(),
      onRightClick: (event) => {
        chart.current?.removeOverlay({ id: event.overlay.id })
        setTimeout(persist)
      },
    })

  useImperativeHandle(ref, () => ({
    draw: (name, text) => void add(name, undefined, text),
    undo: () => {
      const last = chart.current?.getOverlays({ groupId: GROUP }).slice(-1)[0]
      if (last) chart.current?.removeOverlay({ id: last.id })
      persist()
    },
    clear: () => {
      chart.current?.removeOverlay({ groupId: GROUP })
      persist()
    },
    picture: () => chart.current?.getConvertPictureUrl(true, 'png', dark ? '#0e0e0e' : '#ffffff'),
    show: (candles, next) => {
      if (next === timeframe) fit(candles)
      else wanted.current = candles
    },
  }))

  // A new chart per series keeps drawings and data from leaking between symbols.
  useEffect(() => {
    const element = box.current
    if (!element) return
    const instance = init(element, { timezone: 'Asia/Kathmandu' })
    if (!instance) return
    chart.current = instance
    const focusable = element.querySelector<HTMLElement>('[tabindex="1"]')
    focusable?.setAttribute('tabindex', '0')
    focusable?.setAttribute('role', 'application')
    focusable?.setAttribute('aria-label', `${symbol} price chart`)
    let timer: number | undefined
    let gone = false

    instance.setSymbol({ ticker: symbol, pricePrecision: 1, volumePrecision: 0 })
    instance.setPeriod(TIMEFRAMES.find((t) => t.value === timeframe)!.period)
    instance.setDataLoader({
      getBars: async ({ type, timestamp, callback }) => {
        // "forward" is this library's word for older bars.
        if (type === 'backward') return callback([], false)
        try {
          const { bars } = await fetchCandles(symbol, timeframe, PAGE, adjusted, type === 'forward' ? timestamp : null)
          if (gone) return
          callback(bars.map(toBar), { forward: bars.length === PAGE, backward: false })
          if (type === 'init') {
            onEmpty(bars.length === 0)
            if (wanted.current) fit(wanted.current)
            wanted.current = null
            read<SavedDrawing[]>(storageKey, []).forEach((d) => add(d.name, d.points, d.text))
          }
        } catch {
          if (!gone) {
            callback([], false)
            if (type === 'init') onEmpty(true)
          }
        }
      },
      subscribeBar: ({ callback }) => {
        timer = window.setInterval(async () => {
          if (document.hidden) return
          try {
            const { bars } = await fetchCandles(symbol, timeframe, 2, adjusted, null)
            if (!gone) bars.map(toBar).forEach(callback)
          } catch {
            // The next tick tries again.
          }
        }, REFRESH_MS)
      },
      unsubscribeBar: () => window.clearInterval(timer),
    })

    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(element)
    return () => {
      gone = true
      window.clearInterval(timer)
      observer.disconnect()
      chart.current = null
      dispose(element)
    }
    // add and onEmpty are recreated each render; the chart must not be.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, timeframe, adjusted])

  const seriesKey = `${symbol}|${timeframe}|${adjusted}`

  useEffect(() => {
    const instance = chart.current
    if (!instance) return
    instance.setStyles(dark ? 'dark' : 'light')
    const [up, down] = ['#0c9d61', '#e5374b']
    const line = dark ? '#242424' : '#f0f0f0'
    instance.setStyles({
      grid: { horizontal: { color: line }, vertical: { color: line } },
      candle: {
        type: settings.type,
        bar: {
          upColor: up, downColor: down, upBorderColor: up, downBorderColor: down, upWickColor: up, downWickColor: down,
        },
        area: { lineColor: '#ff5a1f', backgroundColor: 'rgba(255, 90, 31, 0.08)' },
      },
      overlay: { line: { color: '#ff5a1f' } },
    })
    // On a narrow screen the readout would cover the candles: show it only while touching.
    const showRule = window.innerWidth < 640 ? 'follow_cross' : 'always'
    instance.setStyles({ candle: { tooltip: { showRule } }, indicator: { tooltip: { showRule } } })
    instance.overrideYAxis({ paneId: 'candle_pane', name: settings.logScale ? 'logarithm' : 'normal' })
  }, [dark, settings.type, settings.logScale, seriesKey])

  useEffect(() => {
    const instance = chart.current
    if (!instance) return
    instance.removeIndicator()
    Object.entries(settings.indicators).forEach(([name, calcParams]) => {
      const onPrice = INDICATORS.find((i) => i.name === name)?.overlay
      instance.createIndicator(
        { name, calcParams, ...(onPrice && { paneId: 'candle_pane' }) },
        onPrice
      )
    })
  }, [settings.indicators, seriesKey])

  useEffect(() => {
    chart.current?.overrideOverlay({ mode })
  }, [mode])

  return <div ref={box} className="h-full w-full" />
})
