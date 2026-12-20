import { cachedOgCard } from '@/app/_og/cached-card'
import { PAGE_SEO } from '@/app/seo.config'

// Fallback alt only: blog pages attach this card with a localized alt (sectionOgImages).
export const alt = PAGE_SEO.blog.ogAlt
export { contentType, generateStaticParams, size } from '@/app/_og/cached-card'
export const dynamic = 'force-static'

export default function OgImage() {
  return cachedOgCard('blog-list', {
    theme: 'violet',
    eyebrow: 'Blog',
    title: 'Software architecture, AI and team practice.',
    subtitle:
      'Practical writing on architecture, AI-assisted delivery and how engineering teams work, from a Lead Software Engineer at Zalo PC.',
    chips: ['Architecture', 'AI in practice', 'System design', 'Team practice'],
    badge: { label: 'Format', value: 'Long-form' },
  })
}
