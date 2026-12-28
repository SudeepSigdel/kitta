/** The last figures seen, kept on this device so a return visit has something dated to show at once. */
const PREFIX = 'saved:'

export function readSaved<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as T | null
  } catch {
    return null
  }
}

export function writeSaved(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Full or blocked storage: the next visit simply waits for the server.
  }
}
