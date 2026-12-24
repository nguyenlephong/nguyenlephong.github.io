'use client'
import { useEffect, useRef, useTransition } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter, usePathname } from '@/i18n/navigation'
import { routing, LOCALE_LABELS, type Locale } from '@/i18n/routing'
import { LuCheck, LuChevronDown } from 'react-icons/lu'
import { keepSpot, returnToSpot } from '@/components/reading/reading-spot'
import { useDismissibleMenu } from '@/components/reading/useDismissibleMenu'
import { track } from '@/lib/analytics'
import {
  localeSwitchPath,
  type ContentLocaleRoute,
} from '@/lib/content/locale-navigation'

interface LocaleSwitcherProps {
  placement?: 'up' | 'down'
  compact?: boolean
  /** Which instance changed the locale, for `locale_change`. */
  source?: 'header' | 'mobile-nav' | 'reader'
}

// Out here so it survives the [locale] layout remount after a switch, which also clears what is set on <html>.
let focusIsDue = false
const setFocusDue = (due: boolean) => {
  focusIsDue = due
}

function readContentLocaleRoute(): ContentLocaleRoute | null {
  const element = document.querySelector<HTMLElement>('[data-content-locales]')
  const fallbackPath = element?.dataset['contentLocaleFallback']
  if (!element || !fallbackPath) return null

  const availableLocales = (element.dataset['contentLocales'] ?? '')
    .split(/\s+/)
    .filter((locale): locale is Locale =>
      routing.locales.includes(locale as Locale),
    )

  return { availableLocales, fallbackPath }
}

export default function LocaleSwitcher({
  placement = 'up',
  compact = false,
  source = 'reader',
}: LocaleSwitcherProps) {
  const t = useTranslations('Footer')
  const router = useRouter()
  const pathname = usePathname()
  const currentLocale = useLocale() as Locale
  const [isPending, startTransition] = useTransition()
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const { ref: rootRef, open, setOpen } = useDismissibleMenu(() => triggerRef.current?.focus())

  useEffect(() => {
    returnToSpot()
    if (!focusIsDue) return
    // Only a visible instance takes focus (the mobile-nav copy closes on navigation).
    triggerRef.current?.focus({ preventScroll: true })
    if (triggerRef.current && document.activeElement === triggerRef.current) {
      setFocusDue(false)
      return
    }
    // No visible switcher this commit: fall back to the skip-link target.
    const frame = requestAnimationFrame(() => {
      if (!focusIsDue) return
      setFocusDue(false)
      document.getElementById('main-content')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [currentLocale])

  function selectLocale(nextLocale: Locale) {
    if (nextLocale === currentLocale) {
      setOpen(false)
      return
    }
    track('locale_change', { from: currentLocale, to: nextLocale, source })
    setOpen(false)
    const target = localeSwitchPath(pathname, nextLocale, readContentLocaleRoute())
    const reading = target === pathname && keepSpot()
    // Same page in another locale: keep the reader's filters, and the anchor unless they read on from it.
    const hash = reading ? '' : window.location.hash
    const href = target === pathname ? `${target}${window.location.search}${hash}` : target
    setFocusDue(true)
    startTransition(() => {
      // An article without this language sends the reader elsewhere: keep it one Back away.
      if (target === pathname) router.replace(href, { locale: nextLocale, scroll: !reading })
      else router.push(href, { locale: nextLocale })
    })
  }

  const current = LOCALE_LABELS[currentLocale]

  return (
    <div
      ref={rootRef}
      className={[
        'locale-menu',
        `locale-menu--${placement}`,
        compact ? 'locale-menu--compact' : '',
        open ? 'is-open' : '',
        isPending ? 'is-pending' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <button
        ref={triggerRef}
        type="button"
        className="locale-menu-trigger"
        aria-expanded={open}
        aria-label={t('language')}
        title={t('language')}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="locale-flag" aria-hidden="true">{current.flag}</span>
        <span className="locale-name">{current.name}</span>
        <LuChevronDown size={14} className="locale-caret" aria-hidden="true" />
      </button>

      {/* Plain buttons, not a listbox: Tab moves between them, so no arrow keys are promised. */}
      <ul className="locale-menu-list" aria-label={t('language')}>
        {routing.locales.map((loc) => {
          const isActive = loc === currentLocale
          const meta = LOCALE_LABELS[loc]
          return (
            <li key={loc}>
              <button
                type="button"
                lang={loc}
                aria-current={isActive ? 'true' : undefined}
                className={`locale-menu-item${isActive ? ' is-active' : ''}`}
                onClick={() => selectLocale(loc)}
              >
                <span className="locale-flag" aria-hidden="true">{meta.flag}</span>
                <span className="locale-name">{meta.name}</span>
                <span className="locale-code" aria-hidden="true">{loc.toUpperCase()}</span>
                {isActive && (
                  <span className="locale-check" aria-hidden="true">
                    <LuCheck size={14} strokeWidth={3} />
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
