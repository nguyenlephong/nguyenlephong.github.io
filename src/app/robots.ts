import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/app/seo.config'

export const dynamic = 'force-static'

// sitemap-pages.xml is a byte copy of sitemap.xml made by the Pages workflow: Search Console stopped
// re-reading /sitemap.xml (last read 2024-09-07), a new URL gets fetched fresh. RSS feeds double as sitemaps.
const SITEMAPS = [
  '/sitemap.xml',
  '/sitemap-pages.xml',
  '/en/blog/feed.xml',
  '/vi/blog/feed.xml',
  '/en/notes/feed.xml',
  '/vi/notes/feed.xml',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/private/', '/api/'],
      },
    ],
    sitemap: SITEMAPS.map((path) => `${SITE_URL}${path}`),
  }
}
