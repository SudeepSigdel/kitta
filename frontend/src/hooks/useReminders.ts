import { useSyncExternalStore } from 'react'

const KEY = 'reminders'
const listeners = new Set<() => void>()

function load() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

let on = load()

export function setReminders(next: boolean) {
  on = next
  try {
    localStorage.setItem(KEY, next ? '1' : '0')
  } catch {
    // The choice then lasts only for this visit.
  }
  listeners.forEach((listener) => listener())
}

export const useReminders = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, () => on)
