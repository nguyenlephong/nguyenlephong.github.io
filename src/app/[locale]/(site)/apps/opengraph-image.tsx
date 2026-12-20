import { routing } from '@/i18n/routing'
import { cachedOgCard } from '@/app/_og/cached-card'
import { OG_SIZE, OG_CONTENT_TYPE } from '@/app/_og/og-shell'
import { PAGE_SEO } from '@/app/seo.config'
import { apps } from '@/app/[locale]/(site)/apps/apps.data'

export const alt = PAGE_SEO.apps.ogAlt
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return routing.locales.map((locale) => ({ locale }))
}
export const dynamic = 'force-static'

export default function OgImage() {
  return cachedOgCard('apps', {
    theme: 'ocean',
    eyebrow: 'Apps',
    title: 'Useful apps I built.',
    subtitle: apps[0]?.copy.en.tagline ?? '',
    chips: [...apps.map((a) => a.name), ...new Set(apps.flatMap((a) => a.platforms))],
    footer: 'nguyenlephong.github.io/apps',
  })
}
