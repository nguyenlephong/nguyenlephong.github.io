import { cachedOgCard } from '@/app/_og/cached-card'
import { PAGE_SEO } from '@/app/seo.config'

// Fallback alt only: notes pages attach this card with a localized alt (sectionOgImages).
export const alt = PAGE_SEO.notes.ogAlt
export { contentType, generateStaticParams, size } from '@/app/_og/cached-card'
export const dynamic = 'force-static'

export default function OgImage() {
  return cachedOgCard('notes-list', {
    theme: 'gold',
    eyebrow: 'Notes',
    title: 'Notes on work, learning and life.',
    subtitle:
      'Shorter notes on career, books, money and everyday decisions, from a Lead Software Engineer at Zalo PC.',
    chips: ['Career', 'Books', 'Money', 'Everyday decisions'],
    badge: { label: 'Format', value: 'Short notes' },
  })
}
