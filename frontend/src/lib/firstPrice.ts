import { useSyncExternalStore } from 'react'

/**
 * On a slow connection the price must not wait behind fonts, the stock list or the charts,
 * so those start once a price is on screen. Pages without a headline price never wait.
 */
const MAX_WAIT_MS = 5000
const waiting = new Set<() => void>()
const headline = typeof location !== 'undefined' && (location.pathname === '/' || location.pathname.startsWith('/stocks/'))
let shown = !headline

export function markFirstPrice() {
  if (shown) return
  shown = true
  waiting.forEach((start) => start())
  waiting.clear()
}
if (!shown) setTimeout(markFirstPrice, MAX_WAIT_MS)

export function afterFirstPrice(start: () => void) {
  if (shown) start()
  else waiting.add(start)
  return () => void waiting.delete(start)
}

export const useAfterFirstPrice = () => useSyncExternalStore(afterFirstPrice, () => shown)
