/** Classic pivot points: the next session's reference levels, from the last session's range. */
export function pivotLevels(high: number, low: number, close: number) {
  const pivot = (high + low + close) / 3
  return {
    resistance: [2 * pivot - low, pivot + (high - low)],
    pivot,
    support: [2 * pivot - high, pivot - (high - low)],
  }
}
