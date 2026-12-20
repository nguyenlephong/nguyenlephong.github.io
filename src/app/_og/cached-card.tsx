import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { OgShell, OG_SIZE, type OgShellProps } from '@/app/_og/og-shell'
import { cachedOgResponse, getCachedOg, hashOgParams, saveOgCache } from '@/lib/og/cache'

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
