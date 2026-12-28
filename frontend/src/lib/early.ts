/** index.html asks for the headline figure while the app is still downloading. */
declare global {
  interface Window {
    __early?: Record<string, Promise<unknown>>
  }
}

/** The answer index.html already asked for, used once; otherwise the normal request. */
export async function early<T>(path: string, request: () => Promise<T>): Promise<T> {
  const pending = window.__early?.[path]
  if (!pending) return request()
  delete window.__early![path]
  const answer = (await pending) as T | null
  return answer ?? request()
}
