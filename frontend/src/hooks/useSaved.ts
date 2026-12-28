import { useEffect, useMemo } from 'react'
import { markFirstPrice } from '../lib/firstPrice'
import { readSaved, writeSaved } from '../lib/saved'

/** Fresh data when there is some, otherwise what was saved, and which of the two it is. */
export function useSaved<T>(key: string, fresh: T | null) {
  const stored = useMemo(() => readSaved<T>(key), [key])
  const value = fresh ?? stored

  useEffect(() => {
    if (fresh) writeSaved(key, fresh)
  }, [key, fresh])
  useEffect(() => {
    if (value) markFirstPrice()
  }, [value])

  return { value, saved: fresh === null && stored !== null }
}
