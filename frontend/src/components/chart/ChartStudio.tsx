import {
  ArrowLeft, Camera, Magnet, Maximize2, Minus, MoveDiagonal, MoveUpRight, PenTool, Ruler, Settings2, Square, StickyNote,
  Tag, Trash2, TrendingUp, Undo2, AlignJustify, Columns3, SeparatorVertical,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Workspace, type WorkspaceHandle } from './Workspace'
import { Segmented } from '../market/Panel'
import { useQuotes } from '../../hooks/useQuotes'
import { useTheme } from '../../hooks/useTheme'
import {
  CHART_TYPES, DEFAULT_SETTINGS, DRAWINGS, INDICATORS, PRESETS, TIMEFRAMES, read, write,
  type ChartType, type SavedSetup, type Settings,
} from '../../lib/chartSetup'

const ICONS: Record<string, typeof Minus> = {
  segment: TrendingUp, rayLine: MoveUpRight, straightLine: MoveDiagonal, horizontalStraightLine: Minus, priceLine: Tag,
  verticalStraightLine: SeparatorVertical, parallelStraightLine: Columns3, fibonacciLine: AlignJustify,
  rectangle: Square, measure: Ruler, brush: PenTool, simpleAnnotation: StickyNote,
}

/** How far back to look, with the candle size that suits each span. */
const RANGES = [
  { label: '1 mo', timeframe: '1D', candles: 23 },
  { label: '6 mo', timeframe: '1D', candles: 135 },
  { label: '1 yr', timeframe: '1D', candles: 265 },
  { label: '5 yr', timeframe: '1W', candles: 260 },
  { label: 'All', timeframe: '1M', candles: 360 },
] as const

const fieldClass = 'rounded-lg bg-zinc-100 px-2 py-1.5 text-sm text-zinc-900 outline-none dark:bg-zinc-800 dark:text-zinc-100'
const toolClass = (on = false) =>
  `flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
    on ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
  }`

interface Props {
  symbol: string
  onSymbol: (symbol: string) => void
  /** Sits inside a scrolling page instead of filling the screen. */
  embedded?: boolean
}

export function ChartStudio({ symbol, onSymbol, embedded = false }: Props) {
  const { isDark } = useTheme()
  const snapshot = useQuotes()
  const workspace = useRef<WorkspaceHandle>(null)
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...read('chart-settings', {}) }))
  const [setups, setSetups] = useState<SavedSetup[]>(() => read('chart-setups', []))
  const [panel, setPanel] = useState(false)
  const [magnet, setMagnet] = useState(true)
  const [empty, setEmpty] = useState(false)
  const [search, setSearch] = useState('')
  const [engaged, setEngaged] = useState(!embedded)
  const chartArea = useRef<HTMLDivElement>(null)
  // Full screen, the symbol is the page's heading; inside another page it is not.
  const Title = embedded ? 'span' : 'h1'

  // Inside a page, the wheel and swipes belong to the page until the chart is
  // clicked or tapped; otherwise scrolling past it would zoom it instead.
  useEffect(() => {
    const area = chartArea.current
    if (!area || engaged) return
    const keepFromChart = (event: Event) => event.stopPropagation()
    const events = ['wheel', 'touchstart', 'touchmove']
    events.forEach((name) => area.addEventListener(name, keepFromChart, { capture: true, passive: true }))
    return () => events.forEach((name) => area.removeEventListener(name, keepFromChart, { capture: true }))
  }, [engaged])

  useEffect(() => write('chart-settings', settings), [settings])
  useEffect(() => setEmpty(false), [symbol, settings.timeframe])

  const change = (patch: Partial<Settings>) => setSettings((current) => ({ ...current, ...patch }))
  const toggle = (name: string, params: number[]) => {
    const next = { ...settings.indicators }
    if (next[name]) delete next[name]
    else next[name] = params
    change({ indicators: next })
  }
  const setParams = (name: string, text: string) => {
    const params = text.split(/[,\s]+/).map(Number).filter((n) => n > 0 && n <= 1000)
    if (params.length) change({ indicators: { ...settings.indicators, [name]: params } })
  }

  const open = (event: FormEvent) => {
    event.preventDefault()
    const next = search.trim().toUpperCase()
    if (next) onSymbol(next)
    setSearch('')
  }

  const saveSetup = () => {
    const name = window.prompt('Name this setup')?.trim()
    if (!name) return
    const next = [...setups.filter((s) => s.name !== name), { name, indicators: settings.indicators, type: settings.type }]
    setSetups(next)
    write('chart-setups', next)
  }

  const download = () => {
    const url = workspace.current?.picture()
    if (!url) return
    const link = document.createElement('a')
    link.href = url
    link.download = `${symbol}-${settings.timeframe}.png`
    link.click()
  }

  const draw = (name: string) => {
    setEngaged(true)
    const text = name === 'simpleAnnotation' ? window.prompt('Note text')?.trim() : undefined
    if (name === 'simpleAnnotation' && !text) return
    workspace.current?.draw(name, text)
  }

  const intraday = ['1m', '5m', '15m', '1h'].includes(settings.timeframe)

  return (
    <div
      onPointerLeave={(e) => embedded && e.pointerType === 'mouse' && setEngaged(false)}
      className={
        embedded
          ? 'flex h-[34rem] flex-col border-y border-zinc-100 dark:border-zinc-800 sm:h-[40rem]'
          : 'fixed inset-0 z-30 flex flex-col bg-white dark:bg-zinc-950'
      }
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-2 py-1.5 dark:border-zinc-800">
        {embedded ? (
          <Link to={`/chart/${symbol}`} aria-label="Open full screen" title="Open full screen" className={toolClass()}>
            <Maximize2 className="h-4 w-4" />
          </Link>
        ) : (
          <Link to={symbol === 'NEPSE' ? '/' : `/stocks/${symbol}`} aria-label="Leave the chart" className={toolClass()}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        )}
        <form onSubmit={open} className="flex items-center gap-2">
          <Title className="text-xl font-extrabold tracking-tight text-zinc-900 dark:text-white">{symbol}</Title>
          <input
            list="chart-symbols"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Change symbol"
            aria-label="Change symbol"
            className={`${fieldClass} w-36`}
          />
          <datalist id="chart-symbols">
            <option value="NEPSE" />
            {snapshot?.quotes.map((q) => <option key={q.symbol} value={q.symbol} />)}
          </datalist>
        </form>
        <div className="thin-scrollbar max-w-full overflow-x-auto">
          <Segmented options={[...TIMEFRAMES]} value={settings.timeframe} onChange={(timeframe) => change({ timeframe })} />
        </div>
        <select aria-label="Chart type" className={fieldClass} value={settings.type} onChange={(e) => change({ type: e.target.value as ChartType })}>
          {CHART_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={download} aria-label="Save chart as a picture" title="Save as picture" className={toolClass()}>
            <Camera className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-expanded={panel}
            onClick={() => setPanel((v) => !v)}
            className="flex items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-1.5 text-sm font-bold text-white dark:bg-white dark:text-zinc-900"
          >
            <Settings2 className="h-4 w-4" /> Indicators
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col-reverse sm:flex-row">
        <div className="thin-scrollbar flex gap-0.5 overflow-auto border-t border-zinc-100 p-1 dark:border-zinc-800 sm:flex-col sm:border-r sm:border-t-0">
          {DRAWINGS.map(({ name, label }) => {
            const Icon = ICONS[name]
            return (
              <button key={name} type="button" aria-label={label} title={label} onClick={() => draw(name)} className={toolClass()}>
                <Icon className="h-4 w-4" />
              </button>
            )
          })}
          <button type="button" aria-pressed={magnet} aria-label="Snap to prices" title="Snap to prices" onClick={() => setMagnet((v) => !v)} className={toolClass(magnet)}>
            <Magnet className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Undo last drawing" title="Undo last drawing (right-click a drawing to delete it)" onClick={() => workspace.current?.undo()} className={toolClass()}>
            <Undo2 className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Clear drawings" title="Clear drawings" onClick={() => window.confirm(`Remove every drawing on ${symbol}?`) && workspace.current?.clear()} className={toolClass()}>
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <div
          ref={chartArea}
          onClick={() => setEngaged(true)}
          className="relative min-h-0 min-w-0 flex-1"
        >
          {!engaged && (
            <p className="pointer-events-none absolute bottom-10 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-zinc-900/80 px-3 py-1 text-xs font-bold text-white">
              Click or tap to zoom and pan
            </p>
          )}
          <Workspace ref={workspace} symbol={symbol} settings={settings} dark={isDark} magnet={magnet} onEmpty={setEmpty} />
          {empty && (
            <p className="absolute inset-x-6 top-1/3 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {intraday ? `No minute-by-minute prices for ${symbol} yet. Try 1D.` : `No price history for ${symbol}.`}
            </p>
          )}

          {panel && (
            <div className="thin-scrollbar absolute inset-y-0 right-0 z-10 w-full max-w-xs space-y-5 overflow-y-auto border-l border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">Ready-made</h2>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button key={p.name} type="button" className={`${fieldClass} font-bold`} onClick={() => change({ indicators: p.indicators })}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">Your setups</h2>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {setups.map((s) => (
                    <button key={s.name} type="button" className={`${fieldClass} font-bold`} onClick={() => change({ indicators: s.indicators, type: s.type })}>
                      {s.name}
                    </button>
                  ))}
                  <button type="button" className="px-2 py-1.5 text-sm font-bold text-blue-700 dark:text-blue-400" onClick={saveSetup}>
                    Save current
                  </button>
                </div>
              </div>

              {[true, false].map((onPrice) => (
                <div key={String(onPrice)}>
                  <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">{onPrice ? 'On the price' : 'Below the price'}</h2>
                  <ul className="mt-1">
                    {INDICATORS.filter((i) => i.overlay === onPrice).map((i) => (
                      <li key={i.name} className="flex items-center justify-between gap-2 py-1">
                        <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                          <input type="checkbox" className="accent-blue-500" checked={Boolean(settings.indicators[i.name])} onChange={() => toggle(i.name, i.params)} />
                          <span>
                            {i.label}
                            {'hint' in i && <span className="block text-xs text-zinc-600 dark:text-zinc-400">{i.hint}</span>}
                          </span>
                        </label>
                        {settings.indicators[i.name] && (
                          <input
                            key={settings.indicators[i.name].join()}
                            aria-label={`${i.label} periods`}
                            defaultValue={settings.indicators[i.name].join(', ')}
                            onBlur={(e) => setParams(i.name, e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && setParams(i.name, e.currentTarget.value)}
                            className={`${fieldClass} w-24`}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-200">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="accent-blue-500" checked={settings.logScale} onChange={(e) => change({ logScale: e.target.checked })} />
                  Logarithmic price scale
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="accent-blue-500" checked={settings.adjusted} onChange={(e) => change({ adjusted: e.target.checked })} />
                  Adjust for bonus and rights shares
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 border-t border-zinc-100 px-2 py-1 dark:border-zinc-800">
        <span className="mr-1 text-xs text-zinc-500 dark:text-zinc-400">Show</span>
        {RANGES.map((range) => (
          <button
            key={range.label}
            type="button"
            onClick={() => {
              // A phone is too narrow for five years of weekly candles.
              const narrow = range.label === '5 yr' && window.innerWidth < 640
              const timeframe = narrow ? '1M' : range.timeframe
              workspace.current?.show(narrow ? 61 : range.candles, timeframe)
              change({ timeframe })
            }}
            className="rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {range.label}
          </button>
        ))}
      </div>
    </div>
  )
}
