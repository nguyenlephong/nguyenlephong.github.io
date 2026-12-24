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
import { saveChoice, storedChoice } from './reader-choice'

export default function ReadingBackgroundSwitcher() {
  const t = useTranslations('Nav.background')
  // Safe as an initial state: the reader sheet mounts this only after a tap, never on the server.
  const [current, setCurrent] = useState(
    () => storedChoice(READING_BACKGROUND_STORAGE_KEY, READING_BACKGROUNDS) ?? 'plain',
  )

  const handlePick = (background: ReadingBackground) => {
    setCurrent(background)
    saveChoice('data-reading-background', READING_BACKGROUND_STORAGE_KEY, background)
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
