import { AreaSeries, HistogramSeries, LineSeries, createChart } from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import { useTheme } from '../../hooks/useTheme'
import { CHART_COLORS } from '../../lib/chartTheme'

export interface HistorySeries {
  label: string
  color: string
  points: Array<{ time: string; value: number; volume?: number | null }>
}

/** One series draws as an area with volume below; several draw as comparable lines. */
export function HistoryChart({ series, height = 260, percent = false }: {
  series: HistorySeries[]
  height?: number
  percent?: boolean
}) {
  const { isDark } = useTheme()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ref.current) return
    const grid = isDark ? CHART_COLORS.gridDark : CHART_COLORS.gridLight
    const chart = createChart(ref.current, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: isDark ? CHART_COLORS.textDark : CHART_COLORS.textLight },
      grid: { vertLines: { visible: false }, horzLines: { color: grid } },
      rightPriceScale: { borderColor: grid },
      timeScale: { borderColor: grid },
      localization: percent ? { priceFormatter: (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%` } : undefined,
    })

    for (const item of series) {
      const data = item.points.map(({ time, value }) => ({ time, value }))
      if (series.length === 1) {
        chart
          .addSeries(AreaSeries, { lineColor: item.color, lineWidth: 2, topColor: `${item.color}40`, bottomColor: `${item.color}00` })
          .setData(data)
        const volume = item.points.filter((p) => p.volume != null)
        if (volume.length) {
          const bars = chart.addSeries(HistogramSeries, { priceScaleId: 'volume', color: '#a1a1aa66', priceFormat: { type: 'volume' } })
          chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } })
          bars.setData(volume.map((p) => ({ time: p.time, value: p.volume as number })))
        }
      } else {
        chart.addSeries(LineSeries, { color: item.color, lineWidth: 2 }).setData(data)
      }
    }
    chart.timeScale().fitContent()
    return () => chart.remove()
  }, [series, isDark, percent])

  return <div ref={ref} style={{ height }} className="w-full" />
}
