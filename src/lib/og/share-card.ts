import { displayName } from '@/app/seo.config'
import { icdnAssetUrl } from '@/lib/assets/icdn'
import { shareCardPath } from '@/lib/og/share-card-path'

/** The image a shared link shows: the page's title, without the site name, in the page's language. */
export function shareCard(locale: string, pagePath: string, title: string) {
  const headline = title.split(' | ').find((part) => part !== displayName(locale)) ?? title
  return {
    url: icdnAssetUrl(shareCardPath(locale, pagePath, headline)),
    type: 'image/jpeg',
    width: 1200,
    height: 630,
    alt: headline,
  }
}
