import { Suspense, lazy, useEffect, useRef, useState } from 'react'

const ChartStudio = lazy(() => import('./ChartStudio').then((m) => ({ default: m.ChartStudio })))

/** The full chart, downloaded and drawn only once it is scrolled into view. */
export function LazyChart() {
  const holder = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const [symbol, setSymbol] = useState('NEPSE')

  useEffect(() => {
    const element = holder.current
    if (!element || seen) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.15 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [seen])

  const placeholder = <div className="h-[34rem] animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900 sm:h-[40rem]" />
  return (
    <div ref={holder}>
      {seen ? (
        <Suspense fallback={placeholder}>
          <ChartStudio symbol={symbol} onSymbol={setSymbol} embedded />
        </Suspense>
      ) : (
        placeholder
      )}
    </div>
  )
}
