import { cachedOgCard } from '@/app/_og/cached-card'
import { OG_SIZE, OG_CONTENT_TYPE } from '@/app/_og/og-shell'
import { PROFILE_OG_CONTENT } from '@/app/_og/profile-og'
import { PAGE_SEO } from '@/app/seo.config'

export const alt = PAGE_SEO.home.ogAlt
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const dynamic = 'force-static'

export default function OgImage() {
  return cachedOgCard('profile', PROFILE_OG_CONTENT)
}
