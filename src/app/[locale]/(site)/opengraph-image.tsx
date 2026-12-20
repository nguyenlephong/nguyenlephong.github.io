import { cachedOgCard } from '@/app/_og/cached-card'
import { PROFILE_OG_CONTENT, PROFILE_OG_CONTENT_VI } from '@/app/_og/profile-og'
import { PAGE_SEO } from '@/app/seo.config'

export const alt = PAGE_SEO.home.ogAlt
export { contentType, generateStaticParams, size } from '@/app/_og/cached-card'
export const dynamic = 'force-static'

export default async function OgImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  // Locales without authored card copy use EN.
  return cachedOgCard('profile', locale === 'vi' ? PROFILE_OG_CONTENT_VI : PROFILE_OG_CONTENT)
}
