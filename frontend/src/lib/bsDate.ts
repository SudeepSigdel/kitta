/** The Nepali (Bikram Sambat) date, which is how book closures and notices are usually quoted. */
import NepaliDate from 'nepali-date-converter'

/** Empty when the date is missing or outside the years the calendar table covers. */
export function bsDate(value: string | null | undefined): string {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '')
  if (!parts) return ''
  try {
    // Built from parts so the day does not shift with the reader's time zone.
    return new NepaliDate(new Date(+parts[1], +parts[2] - 1, +parts[3])).format('D MMMM YYYY')
  } catch {
    return ''
  }
}
