'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { loadDone, newMarksCss, readMarksCss, recordVisit } from './read-marks'

/** Marks the articles this reader has finished, and those published since their last visit, in every list. */
export default function ReadMarks({ locale }: Readonly<{ locale: string }>) {
  const pathname = usePathname() // read again on every page: the last one may have been finished

  useEffect(() => {
    const sheet = new CSSStyleSheet()
    const vi = locale === 'vi'
    sheet.replaceSync(
      newMarksCss(recordVisit(), vi ? 'Mới từ lần ghé trước' : 'New since your last visit') +
        readMarksCss(loadDone(), vi ? 'Đã đọc' : 'Already read'),
    )
    document.adoptedStyleSheets.push(sheet)
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet)
    }
  }, [locale, pathname])

  return null
}
