import { cachedOgCard } from '@/app/_og/cached-card'
import { PAGE_SEO } from '@/app/seo.config'

export const alt = PAGE_SEO.gallery.ogAlt
export { contentType, generateStaticParams, size } from '@/app/_og/cached-card'
export const dynamic = 'force-static'

export default function OgImage() {
  return cachedOgCard('gallery', {
    theme: 'light',
    eyebrow: 'Gallery',
    title: 'Photos and certificates.',
    subtitle:
      'BonBon Mobility winning Tasco Foundry Wash3000, its $500K pre-seed, and the awards and certificates behind the CV, each linked to its source.',
    chips: ['BonBon Mobility', 'Wash3000 winner', '$500K pre-seed', 'Best Rookie of the Year 2019'],
  })
}
