import { routing } from '@/i18n/routing'
import { webManifest } from '@/lib/web-manifest'

export const dynamic = 'force-static'

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return routing.locales.filter((locale) => locale !== routing.defaultLocale).map((locale) => ({ locale }))
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  return Response.json(webManifest((await params).locale), {
    headers: { 'Content-Type': 'application/manifest+json' },
  })
}
