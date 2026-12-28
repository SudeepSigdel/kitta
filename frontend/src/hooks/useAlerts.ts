import { useSyncExternalStore } from 'react'
import type { PriceAlert } from '../lib/alerts'

const KEY = 'price-alerts'
const listeners = new Set<() => void>()

function load(): PriceAlert[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

let alerts = load()

export function setAlerts(next: PriceAlert[]) {
  alerts = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Blocked storage: alerts then last only for this visit.
  }
  listeners.forEach((listener) => listener())
}

export const getAlerts = () => alerts

export function useAlerts() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getAlerts)
}
