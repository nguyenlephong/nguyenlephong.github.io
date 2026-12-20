import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { OgShell, OG_CONTENT_TYPE, OG_SIZE, type OgShellProps } from '@/app/_og/og-shell'
import { routing } from '@/i18n/routing'
import { cachedOgResponse, getCachedOg, hashOgParams, saveOgCache } from '@/lib/og/cache'

export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

/** One card per locale; `next dev` renders them on demand. */
export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return routing.locales.map((locale) => ({ locale }))
}

/** Renders a share card once; editing its copy or the shell layout changes the key, so no stale PNG ships. */
export async function cachedOgCard(name: string, card: OgShellProps): Promise<Response> {
  const shell = readFileSync(join(process.cwd(), 'src/app/_og/og-shell.tsx'), 'utf8')
  const cacheKey = `${name}-${hashOgParams({ card, shell })}`
  const cached = getCachedOg(cacheKey)
  if (cached) return cachedOgResponse(cached)

  const response = new ImageResponse(<OgShell {...card} />, { ...OG_SIZE })
  await saveOgCache(cacheKey, response.clone())
  return response
}
