import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light'

// One shared value, so charts and every other consumer change together.
function initial(): Theme {
  try {
    const stored = localStorage.getItem('theme')
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // Private window or disabled storage.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

let current: Theme = initial()
const listeners = new Set<() => void>()

function apply(theme: Theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.classList.toggle('light', theme === 'light')
}
apply(current)

function setTheme(theme: Theme) {
  current = theme
  apply(theme)
  try {
    localStorage.setItem('theme', theme)
  } catch {
    // The choice just won't persist.
  }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => current)
  return { theme, setTheme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'), isDark: theme === 'dark' }
}
