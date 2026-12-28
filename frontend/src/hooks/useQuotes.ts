import { afterFirstPrice } from '../lib/firstPrice'
import { useEffect, useState } from 'react'
import { fetchQuotes, type MarketMeta, type MarketQuote } from '../lib/marketApi'

type Snapshot = MarketMeta & { quotes: MarketQuote[] }

// One poll shared by every component that needs current prices.
const REFRESH_MS = 60_000
let cached: Snapshot | null = null
let timer: ReturnType<typeof setInterval> | null = null
const listeners = new Set<(snapshot: Snapshot) => void>()

function load() {
  fetchQuotes()
    .then((snapshot) => {
      cached = snapshot
      listeners.forEach((listener) => listener(snapshot))
    })
    .catch(() => {
      // Keep the last snapshot; pages that need quotes show their own loading state.
    })
}

export function useQuotes(): Snapshot | null {
  const [snapshot, setSnapshot] = useState(cached)

  useEffect(() => {
    listeners.add(setSnapshot)
    if (!timer) {
      afterFirstPrice(load)
      timer = setInterval(load, REFRESH_MS)
    } else if (cached) {
      setSnapshot(cached)
    }
    return () => {
      listeners.delete(setSnapshot)
      if (listeners.size === 0 && timer) {
        clearInterval(timer)
        timer = null
      }
    }
  }, [])

  return snapshot
}
