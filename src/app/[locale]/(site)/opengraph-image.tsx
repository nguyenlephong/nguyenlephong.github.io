import { cachedOgCard } from '@/app/_og/cached-card'
import { OG_SIZE, OG_CONTENT_TYPE } from '@/app/_og/og-shell'
import { PROFILE_OG_CONTENT, PROFILE_OG_CONTENT_VI } from '@/app/_og/profile-og'
import { PAGE_SEO } from '@/app/seo.config'
import { routing } from '@/i18n/routing'

export const alt = PAGE_SEO.home.ogAlt
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const dynamic = 'force-static'

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return routing.locales.map((locale) => ({ locale }))
}

export default async function OgImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  // Locales without authored card copy use EN.
  return cachedOgCard('profile', locale === 'vi' ? PROFILE_OG_CONTENT_VI : PROFILE_OG_CONTENT)
}
