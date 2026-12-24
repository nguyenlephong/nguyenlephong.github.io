'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { loadDone, readMarksCss } from './read-marks'

/** Marks the articles this reader has finished, wherever a list links to them. */
export default function ReadMarks({ locale }: Readonly<{ locale: string }>) {
  const pathname = usePathname() // read again on every page: the last one may have been finished

  useEffect(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(readMarksCss(loadDone(), locale === 'vi' ? 'Đã đọc' : 'Already read'))
    document.adoptedStyleSheets.push(sheet)
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet)
    }
  }, [locale, pathname])

  return null
}
