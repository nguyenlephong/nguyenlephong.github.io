import { routing } from '@/i18n/routing'
import { cachedOgCard } from '@/app/_og/cached-card'
import { OG_SIZE, OG_CONTENT_TYPE } from '@/app/_og/og-shell'
import { PAGE_SEO } from '@/app/seo.config'

// Fallback alt only: Studio pages attach this card with a localized alt (buildStaticPageMetadata).
export const alt = PAGE_SEO.studio.ogAlt
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return routing.locales.map((locale) => ({ locale }))
}
export const dynamic = 'force-static'

export default function OgImage() {
  return cachedOgCard('studio', {
    theme: 'ocean',
    eyebrow: 'Engineering Studio',
    title: 'Delivery checklists and system maps.',
    subtitle:
      'The checklists and system maps I use to scope work, ship releases and roll them out safely, plus how I set up AI coding agents.',
    chips: ['Checklists', 'System maps', 'Release rollout', 'AI setup'],
    badge: { label: 'Format', value: 'Working tools' },
  })
}
