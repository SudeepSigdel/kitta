import { useMemo } from 'react'
import { REFRESH_INTERVAL_MS } from '../config'
import { fetchStocks } from '../lib/api'
import { useAfterFirstPrice } from '../lib/firstPrice'
import type { Stock } from '../types'
import { usePolling } from './usePolling'

export function useStocks(family?: string) {
  const ready = useAfterFirstPrice()
  const { data, loading, error, lastUpdated, refresh } = usePolling(
    () => (ready ? fetchStocks(family) : new Promise<never>(() => {})),
    [family, ready],
    REFRESH_INTERVAL_MS
  )

  const stocks: Stock[] = useMemo(() => data?.stocks ?? [], [data])

  return { stocks, count: data?.count ?? 0, loading, error, lastUpdated, refresh }
}
