import { useEffect, useState } from 'react'
import { api } from '../lib/api'

let request: Promise<Record<string, string>> | null = null

/** Company names, fetched once when first wanted. */
export function useNames(wanted: boolean) {
  const [names, setNames] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!wanted) return
    request ??= api.get<Record<string, string>>('/api/names').then((r) => r.data).catch(() => {
      request = null
      return {}
    })
    void request.then(setNames)
  }, [wanted])
  return names
}
