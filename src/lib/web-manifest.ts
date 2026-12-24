import type { MetadataRoute } from 'next'
import { routing } from '@/i18n/routing'

/** English keeps the address the app was first installed from, so those installs still update. */
export function webManifestPath(locale: string): string {
  return locale === routing.defaultLocale ? '/manifest.webmanifest' : `/${locale}/manifest.webmanifest`
}

/** The installed app opens in the language of the page it was installed from. */
export function webManifest(locale: string): MetadataRoute.Manifest {
  return {
    name: 'Nguyen Le Phong',
    short_name: 'Phong',
    description:
      'A personal site with essays, notes, and technical writing that stays readable offline.',
    start_url: `/${locale}`,
    scope: '/',
    display: 'standalone',
    background_color: '#fafaf7',
    theme_color: '#0f1115',
    icons: [
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
      {
        src: '/favicon/favicon-32x32.png',
        sizes: '32x32',
        type: 'image/png',
      },
      {
        src: '/favicon/favicon-16x16.png',
        sizes: '16x16',
        type: 'image/png',
      },
    ],
  }
}
