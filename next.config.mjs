import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import createNextIntlPlugin from 'next-intl/plugin'

const { version: appVersion } = JSON.parse(
  readFileSync(new URL('./app-version.json', import.meta.url), 'utf-8'),
)

// Precompile catalogs at build time so the ICU parser (intl-messageformat) stays out of the
// client bundle (MEP-71). Catalogs must stay plain ICU strings: no arrays, no t.raw.
const withNextIntl = createNextIntlPlugin({
  requestConfig: './src/i18n/request.ts',
  experimental: {
    messages: { path: './messages', format: 'json', precompile: true },
  },
})
const isDevelopment = process.env.NODE_ENV === 'development'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The production build remains a pure static export. Keeping export mode on
  // during `next dev` makes concurrent first-route compilation race while
  // updating prerender-manifest.json in Next 16.
  output: isDevelopment ? undefined : "export",
  // Dev only: lets one named tunnel host (e.g. a Cloudflare quick tunnel) load dev
  // chunks and the HMR socket for live phone previews. Pinned to the exact host,
  // never a wildcard. No effect on the static export.
  allowedDevOrigins: process.env.DEV_TUNNEL_HOST ? [process.env.DEV_TUNNEL_HOST] : [],
  // `next dev` would otherwise write its own sections into AGENTS.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // The custom document is required by the exported production artifact.
    // Development uses Next's built-in 404 so a concurrent missing-route
    // compile cannot contend with valid first-route compilation.
    globalNotFound: !isDevelopment,
  },
  images: {unoptimized: true},
  env: {
    NEXT_PUBLIC_APP_VERSION: appVersion,
    // Inlined at build time so the off branch in the site layout is tree-shaken (MEP-66).
    GOOGLE_THIRD_PARTY: process.env.GOOGLE_THIRD_PARTY === 'on' ? 'on' : 'off',
  },
};

export default withNextIntl(nextConfig);
