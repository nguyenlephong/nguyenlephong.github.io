import { getTranslations } from 'next-intl/server'
import { formatContentDate } from '@/lib/content/format-date'

const MONTH_MS = 30 * 24 * 60 * 60 * 1000

interface ArticleDatesProps {
  locale: string
  date: string
  updated?: string
}

/** The day an article came out and, when it was reworked at least a month later, the day of that. */
export default async function ArticleDates({ locale, date, updated }: Readonly<ArticleDatesProps>) {
  const t = await getTranslations({ locale, namespace: 'Author' })
  const reworked = updated && Date.parse(updated) - Date.parse(date) >= MONTH_MS
  // The year is already on the line when both days share it; without it the line fits a phone.
  const day = (iso: string) =>
    iso.slice(0, 4) === date.slice(0, 4)
      ? new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(iso))
      : formatContentDate(iso, locale)
  return (
    <>
      <time dateTime={date}>{formatContentDate(date, locale, 'long')}</time>
      {reworked && (
        <>
          <span aria-hidden="true">·</span>
          <span>{t.rich('updated', { date: () => <time dateTime={updated}>{day(updated)}</time> })}</span>
        </>
      )}
    </>
  )
}
