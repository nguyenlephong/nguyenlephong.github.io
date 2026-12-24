/** "5 thg 9, 2026" or, with a long month, "5 tháng 9, 2026"; an unreadable date is shown as authored. */
export function formatContentDate(iso: string, locale: string, month: 'short' | 'long' = 'short'): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  // A YYYY-MM-DD date is UTC midnight; the reader's own zone would show the day before in the Americas.
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month, day: 'numeric', timeZone: 'UTC' }).format(date)
}
