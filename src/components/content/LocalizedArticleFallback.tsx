'use client'

import { Link } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'
import { track } from '@/lib/analytics'

type Surface = 'blog' | 'notes'

interface LocalizedArticleFallbackProps {
  articlePath: string
  availableVariants: Array<{ label: string; locale: Locale }>
  className: string
  requestedLocale: Locale
  redirectHref?: string
  slug: string
  surface: Surface
  title: string
  titleLocale: Locale
  /** Articles to open right away, in the first available language. */
  starters?: { heading: string; items: Array<{ href: string; slug: string; title: string; minutes: string }> }
  labels: {
    description: string
    eyebrow: string
  }
}

export default function LocalizedArticleFallback({
  articlePath,
  availableVariants,
  className,
  requestedLocale,
  redirectHref,
  slug,
  surface,
  title,
  titleLocale,
  starters,
  labels,
}: LocalizedArticleFallbackProps) {
  return (
    <main
      className={className}
      data-content-locale-fallback="true"
      data-content-locale-redirect={redirectHref ? 'true' : undefined}
    >
      {redirectHref && (
        <meta httpEquiv="refresh" content={`0;url=${redirectHref}`} />
      )}
      <section
        className="blog-locale-fallback"
        aria-labelledby="content-fallback-title"
      >
        <p className="blog-locale-fallback__eyebrow">{labels.eyebrow}</p>
        <h1
          id="content-fallback-title"
          className="blog-locale-fallback__title"
          lang={titleLocale}
        >
          {title}
        </h1>
        <p className="blog-locale-fallback__description">
          {labels.description}
        </p>
        <ul className="blog-locale-fallback__actions">
          {availableVariants.map(({ label, locale }) => {
            return (
              <li key={locale}>
                <Link
                  className="blog-locale-fallback__link"
                  href={articlePath}
                  locale={locale}
                  hrefLang={locale}
                  onClick={() =>
                    track('content_fallback_language_click', {
                      from_locale: requestedLocale,
                      slug,
                      surface,
                      to_locale: locale,
                    })
                  }
                >
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
        {starters && (
          <>
            <h2 className="blog-locale-fallback__starters">{starters.heading}</h2>
            <ul>
              {starters.items.map(({ href, slug: starter, title: name, minutes }) => (
                <li key={starter}>
                  <Link
                    href={href}
                    locale={availableVariants[0].locale}
                    lang={availableVariants[0].locale}
                    hrefLang={availableVariants[0].locale}
                    onClick={() =>
                      track('content_fallback_language_click', {
                        from_locale: requestedLocale,
                        slug: starter,
                        surface,
                        to_locale: availableVariants[0].locale,
                      })
                    }
                  >
                    {name}
                  </Link>{' '}
                  <span>{minutes}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  )
}
