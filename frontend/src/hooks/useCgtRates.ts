import { useState } from 'react'
import { DEFAULT_CGT, type CgtRates } from '../lib/nepseMath'

const KEY = 'cgt-rates'

function load(): CgtRates {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved && saved.short >= 0 && saved.short <= 1 && saved.long >= 0 && saved.long <= 1) return saved
  } catch {
    // Unreadable or blocked storage: use the default.
  }
  return DEFAULT_CGT
}

export function useCgtRates() {
  const [rates, setRates] = useState<CgtRates>(load)
  const change = (next: CgtRates) => {
    setRates(next)
    try {
      localStorage.setItem(KEY, JSON.stringify({ short: next.short, long: next.long }))
    } catch {
      // The choice then lasts only for this visit.
    }
  }
  return [rates, change] as const
}
