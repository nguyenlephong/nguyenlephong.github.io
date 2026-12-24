import { createHash } from 'node:crypto'

/** Bump with any change to the drawing in scripts/share-cards.mjs, so every page gets a new image URL. */
const CARD_DESIGN = 1

/**
 * Media-host path of a page's share image. The hash covers the headline: a retitled page points at a
 * card nobody has drawn yet and `npm run cards:check` fails, so an old headline can never ship.
 */
export function shareCardPath(locale: string, pagePath: string, headline: string): string {
  // Page 2 onwards shares the card of page one.
  const page = pagePath.replace(/\/page\/\d+$/, '').split('/').filter(Boolean).join('-') || 'home'
  const hash = createHash('sha256')
    .update(JSON.stringify([CARD_DESIGN, headline]))
    .digest('hex')
    .slice(0, 8)
  return `/og/cards/${locale}/${page}-${hash}.jpg`
}
