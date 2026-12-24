import { routing } from '@/i18n/routing'
import { webManifest } from '@/lib/web-manifest'

export const dynamic = 'force-static'

export default function manifest() {
  return webManifest(routing.defaultLocale)
}
