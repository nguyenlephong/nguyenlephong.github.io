import { routing } from '@/i18n/routing'
import { cachedOgCard } from '@/app/_og/cached-card'
import { OG_SIZE, OG_CONTENT_TYPE } from '@/app/_og/og-shell'
import { PAGE_SEO } from '@/app/seo.config'

export const alt = PAGE_SEO.about.ogAlt
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return routing.locales.map((locale) => ({ locale }))
}
export const dynamic = 'force-static'

export default function OgImage() {
  return cachedOgCard('about', {
    theme: 'ocean',
    eyebrow: 'About',
    title: 'How I got here, and how I work.',
    subtitle:
      'From an outsourcing agency to Lead at Zalo PC, a CTO handover in between, and co-founding BonBon Mobility.',
    chips: ['Zalo PC', 'BonBon Mobility', 'LogiUP', 'Feature flags'],
    badge: { label: 'Shipping since', value: '2018' },
  })
}
