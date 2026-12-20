import { cachedOgCard } from '@/app/_og/cached-card'
import { PAGE_SEO } from '@/app/seo.config'
import { apps } from '@/app/[locale]/(site)/apps/apps.data'

export const alt = PAGE_SEO.apps.ogAlt
export { contentType, generateStaticParams, size } from '@/app/_og/cached-card'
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
