/** Matches a short code or a company name; codes that start with the query come first. */
export function searchShares(query: string, symbols: Iterable<string>, names: Record<string, string>, limit = 8): string[] {
  const q = query.trim().toUpperCase()
  if (!q) return []
  const rank = (symbol: string) => {
    if (symbol === q) return 0
    if (symbol.startsWith(q)) return 1
    const name = (names[symbol] ?? '').toUpperCase()
    // Names are only searched once the query is long enough to mean something.
    if (q.length >= 3 && name.startsWith(q)) return 2
    if (symbol.includes(q)) return 3
    return q.length >= 3 && name.includes(q) ? 4 : null
  }
  return [...symbols]
    .map((symbol) => ({ symbol, at: rank(symbol) }))
    .filter((x): x is { symbol: string; at: number } => x.at !== null)
    .sort((a, b) => a.at - b.at || a.symbol.localeCompare(b.symbol))
    .slice(0, limit)
    .map((x) => x.symbol)
}
