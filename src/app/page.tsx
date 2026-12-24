import type { Metadata } from 'next'
import { shareCard } from '@/lib/og/share-card'
import { routing } from '@/i18n/routing'
import { SITE, SITE_URL } from '@/app/seo.config'
import enMessages from '../../messages/en.json'
import {
  buildSiteNavigationSchema,
  buildWebsiteSchema,
} from '@/lib/seo/profile-schema'
import { serializeJsonLd } from '@/lib/seo/json-ld'
import { SITE_SECTIONS, sectionUrl } from '@/lib/seo/site-sections'

const DEFAULT = `/${routing.defaultLocale}`

// A language the reader chose here before (next-intl's cookie) wins over English.
const OPEN_HOME = `window.location.replace("/"+((document.cookie.match(/NEXT_LOCALE=(${routing.locales.join('|')})\\b/)||[])[1]||"${routing.defaultLocale}")+location.search+location.hash);`

// Read from the same messages SEO.home as /en, so the stub and the page it hands
// off to never disagree about what the site is called (MEP-61).
const SEO_TITLE = enMessages.SEO.home.title
const SEO_DESCRIPTION = enMessages.SEO.home.description

const localeLanguages: Record<string, string> = {}
for (const loc of routing.locales) localeLanguages[loc] = `${SITE_URL}/${loc}`
localeLanguages['x-default'] = `${SITE_URL}${DEFAULT}`

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SEO_TITLE,
  description: SEO_DESCRIPTION,
  alternates: {
    canonical: DEFAULT,
    languages: localeLanguages,
  },
  openGraph: {
    type: 'profile',
    siteName: SITE.name,
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    url: `${SITE_URL}${DEFAULT}`,
    images: [shareCard(routing.defaultLocale, '/', SEO_TITLE)],
    locale: 'en_US',
    alternateLocale: ['vi_VN', 'zh_CN', 'ja_JP', 'ko_KR', 'fr_FR'],
  },
  twitter: {
    card: 'summary_large_image',
    creator: '@nguyenlephong17',
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
  },
}

export default function RootPage() {
  const websiteSchema = buildWebsiteSchema(SEO_DESCRIPTION)
  const navigationSchema = buildSiteNavigationSchema(routing.defaultLocale)
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        {/* Without JavaScript. Crawlers read the Metadata-injected og:* / twitter:* tags before following this. */}
        <noscript>
          <meta httpEquiv="refresh" content={`0;url=${DEFAULT}`} />
        </noscript>
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(navigationSchema) }}
        />
        <script dangerouslySetInnerHTML={{ __html: OPEN_HOME }} />
        <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
          <h1>Nguyen Le Phong</h1>
          <p>
            Redirecting to{' '}
            <a href={DEFAULT}>Nguyen Le Phong, Lead Software Engineer</a>…
          </p>
          <nav aria-label="Main sections">
            <ul>
              {SITE_SECTIONS.map((section) => (
                <li key={section.id}>
                  <a href={sectionUrl(section, routing.defaultLocale)}>
                    {section.name}
                  </a>
                  {': '}
                  {section.description}
                </li>
              ))}
            </ul>
          </nav>
        </main>
      </body>
    </html>
  )
}
