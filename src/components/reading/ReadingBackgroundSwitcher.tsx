'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { LuPalette } from 'react-icons/lu'
import { track } from '@/lib/analytics'
import ReaderMenu from '@/components/reading/ReaderMenu'
import {
  READING_BACKGROUNDS,
  READING_BACKGROUND_STORAGE_KEY,
  type ReadingBackground,
} from './ReadingBackgroundScript'

function applyBackground(background: ReadingBackground) {
  document.documentElement.setAttribute('data-reading-background', background)
  try {
    localStorage.setItem(READING_BACKGROUND_STORAGE_KEY, background)
  } catch {
    // ignore
  }
}

/** Safe as an initial state: the reader sheet mounts this only after a tap, never on the server. */
function storedBackground(): ReadingBackground {
  try {
    const stored = localStorage.getItem(READING_BACKGROUND_STORAGE_KEY)
    return READING_BACKGROUNDS.find((background) => background === stored) ?? 'plain'
  } catch {
    return 'plain'
  }
}

export default function ReadingBackgroundSwitcher() {
  const t = useTranslations('Nav.background')
  const [current, setCurrent] = useState(storedBackground)

  const handlePick = (background: ReadingBackground) => {
    setCurrent(background)
    applyBackground(background)
    track('reading_background_change', { background })
  }

  return (
    <ReaderMenu
      icon={<LuPalette size={16} aria-hidden="true" />}
      title={t('label')}
      options={READING_BACKGROUNDS}
      current={current}
      currentName={t(current)}
      onPick={handlePick}
    >
      {(id) => (
        <>
          <span className={`reader-menu__swatch reader-menu__swatch--${id}`} aria-hidden="true" />
          <span className="reader-menu__name">{t(id)}</span>
        </>
      )}
    </ReaderMenu>
  )
}
