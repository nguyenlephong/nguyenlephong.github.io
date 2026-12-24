'use client'
import { useEffect } from 'react'
import { useLocale } from 'next-intl'
import { usePathname } from 'next/navigation'
import {
  parseThemeSetting,
  resolveTheme,
  THEME_MEDIA_QUERY,
  THEME_STORAGE_KEY,
} from './theme-preference'
import { FONT_STORAGE_KEY, READING_FONTS } from '@/components/font/FontScript'
import {
  READING_BACKGROUND_STORAGE_KEY,
  READING_BACKGROUNDS,
} from '@/components/reading/ReadingBackgroundScript'
import { storedChoice } from '@/components/reading/reader-choice'

function applyStoredPreferences(): void {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    const setting = parseThemeSetting(stored)
    const theme = resolveTheme(
      setting,
      window.matchMedia(THEME_MEDIA_QUERY).matches,
    )
    document.documentElement.setAttribute('data-theme', theme)
    applyStoredChoice('data-reading-font', FONT_STORAGE_KEY, READING_FONTS)
    applyStoredChoice('data-reading-background', READING_BACKGROUND_STORAGE_KEY, READING_BACKGROUNDS)
  } catch {
    /* storage is blocked: keep what the page shows */
  }
}

function applyStoredChoice(attribute: string, key: string, allowed: readonly string[]): void {
  const stored = storedChoice(key, allowed)
  if (stored) document.documentElement.setAttribute(attribute, stored)
}

/**
 * Re-applies the reader's theme, font and background after a locale or route
 * change: switching language renders a new <html> without those attributes.
 * A choice made in another tab arrives as a storage event and applies here too.
 */
export default function ThemeSync() {
  const locale = useLocale()
  const pathname = usePathname()

  useEffect(() => {
    applyStoredPreferences()
  }, [locale, pathname])

  useEffect(() => {
    window.addEventListener('storage', applyStoredPreferences)
    return () => window.removeEventListener('storage', applyStoredPreferences)
  }, [])

  return null
}
