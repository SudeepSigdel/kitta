import { Line } from 'react-chartjs-2'
import { useConfidenceHistory } from '../../hooks/useConfidenceHistory'
import { useTheme } from '../../hooks/useTheme'
import '../../lib/chartRegistry'
import { baseChartOptions } from '../../lib/chartTheme'
import { formatDateShort } from '../../lib/format'
import { SignalBadge } from '../ui/SignalBadge'
import { trendFromDelta, TrendIndicator } from '../ui/TrendIndicator'

export function SignalHistoryPanel({
  symbol,
  confidence,
  verdict,
  date,
}: {
  symbol: string
  confidence: number | null
  verdict: string | null
  date: string | null
}) {
  const entries = useConfidenceHistory(symbol, confidence, verdict, date)
  const { isDark } = useTheme()

  if (entries.length < 2) {
    return (
      <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Model score over time</p>
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          The history builds up as you view this stock on different days.
        </p>
      </div>
    )
  }

  const delta = entries[entries.length - 1].confidence - entries[0].confidence
  const direction = trendFromDelta(delta, 0.02)

  const chartData = {
    labels: entries.map((e) => formatDateShort(e.date)),
    datasets: [
      {
        label: 'Up score',
        data: entries.map((e) => Math.round(e.confidence * 100)),
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.08)',
        fill: true,
        borderWidth: 1.5,
        pointRadius: 2,
        tension: 0.2,
      },
    ],
  }

  return (
    <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Model score over time</p>
        <TrendIndicator direction={direction} />
      </div>
      <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
        Kept in this browser, one entry per day.
      </p>
      <div className="mt-3 h-32">
        <Line data={chartData} aria-label="Up score on the days you viewed this stock" options={baseChartOptions(isDark, { min: 0, max: 100 })} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {entries.slice(-14).map((e) => (
          <SignalBadge key={e.date} verdict={e.verdict} />
        ))}
      </div>
    </div>
  )
}
