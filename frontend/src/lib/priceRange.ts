/** A range worked out from old prices would start from the wrong place, so it is hidden. */
export function rangeIsCurrent(asOf: string, session: string | null | undefined, maxDays = 7) {
  if (!session) return false
  const days = (Date.parse(session) - Date.parse(asOf)) / 86_400_000
  return days >= 0 && days <= maxDays
}
