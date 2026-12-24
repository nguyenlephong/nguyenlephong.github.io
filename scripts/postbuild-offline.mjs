#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createArtifactIndex, toPosix } from './lib/artifact-index.mjs'
import { extractDocumentAssetReferences, uniqueSorted } from './lib/document-assets.mjs'
import { mapWithConcurrency } from './lib/map-with-concurrency.mjs'
import {
  buildServiceWorkerSource,
  DEFAULT_LOCALE,
  hasPrivateOrSignedRemoteMediaQuery,
  OFFLINE_MANIFEST_VERSION_META,
} from './lib/service-worker-source.mjs'
import { LOCALES } from './lib/site-routes.mjs'

export {
  assertManifestVersion,
  hasPrivateOrSignedRemoteMediaQuery,
  installRequiredShell,
} from './lib/service-worker-source.mjs'

const ROOT = process.cwd()
const OUT_DIR = path.resolve(ROOT, 'out')
const APP_VERSION_FILE = path.resolve(ROOT, 'app-version.json')
const CDN_BACKED_EXPORT_PATHS = ['og', 'assets/blog', 'assets/notes', 'assets/photos']
const BUILD_ONLY_EXPORT_PATHS = ['og-cache']
const DEFAULT_HTML_FILE_CONCURRENCY = 16
// Bump when worker logic changes so every visitor gets a fresh cache generation.
const SW_SCHEMA_VERSION = 2
// Locale-agnostic install shell. Each locale's home and offline page live in
// localeShells and are installed only for the locale a visitor actually uses.
const ESSENTIAL_SHELL_FILES = [
  'index.html',
  '404.html',
  '_not-found.html',
  'favicon.ico',
  'icon.png',
  'apple-icon.png',
  'manifest.webmanifest',
]

function localeShellFiles(locale) {
  return [`${locale}.html`, `${locale}/offline.html`]
}

async function removeCdnBackedExportAssets(outDir, artifactIndex) {
  await Promise.all(
    CDN_BACKED_EXPORT_PATHS.map((relativePath) => artifactIndex
      ? artifactIndex.removeTree(relativePath)
      : fs.rm(path.join(outDir, relativePath), { recursive: true, force: true })),
  )
}

export async function pruneBuildOnlyExportAssets(outDir = OUT_DIR, artifactIndex = null) {
  await Promise.all(
    BUILD_ONLY_EXPORT_PATHS.map((relativePath) => artifactIndex
      ? artifactIndex.removeTree(relativePath)
      : fs.rm(path.join(outDir, relativePath), { recursive: true, force: true })),
  )
}

function routeUrlFromOutFile(relativePath) {
  const rel = toPosix(relativePath)
  if (rel === 'index.html') return '/index.html'
  return `/${rel}`
}

function hashContent(value) {
  return createHash('sha256').update(value).digest('hex').slice(0, 16)
}

function hashRecord(value) {
  return hashContent(JSON.stringify(value))
}

function htmlFileConcurrency() {
  const value = Number(process.env.OFFLINE_HTML_CONCURRENCY ?? DEFAULT_HTML_FILE_CONCURRENCY)
  if (!Number.isFinite(value) || value < 1) return DEFAULT_HTML_FILE_CONCURRENCY
  return Math.trunc(value)
}

function isLocaleScoped(relativePath, locale) {
  return relativePath === `${locale}.html` || relativePath.startsWith(`${locale}/`)
}

function isLocaleOfflineFile(relativePath, locale) {
  if (!isLocaleScoped(relativePath, locale)) return false
  if (relativePath.endsWith('opengraph-image.png')) return false
  return relativePath.endsWith('.html')
}

function isRuntimeAsset(relativePath) {
  return relativePath.startsWith('_next/')
}

async function readAppVersion() {
  const raw = await fs.readFile(APP_VERSION_FILE, 'utf8')
  const parsed = JSON.parse(raw)
  return String(parsed.version ?? '0')
}

export function extractResolvedRemoteMediaAssets(html) {
  const remoteAssets = []
  const sourcePattern = /\b(?:src|poster)=["'](https?:\/\/[^"'<>]+)["']/gi
  const candidates = [...html.matchAll(sourcePattern)].map((match) => match[1])
  // Gallery cards list 480w/800w variants; the browser may pick any of them.
  for (const match of html.matchAll(/\bsrcset=["']([^"'<>]+)["']/gi)) {
    for (const candidate of match[1].split(',')) {
      const url = candidate.trim().split(/\s+/)[0]
      if (/^https?:\/\//i.test(url)) candidates.push(url)
    }
  }
  for (const candidate of candidates) {
    try {
      const url = new URL(candidate)
      if (
        !url.username &&
        !url.password &&
        !hasPrivateOrSignedRemoteMediaQuery(url)
      ) {
        remoteAssets.push(url.href)
      }
    } catch {
      // Artifact verification owns malformed output; do not broaden ownership.
    }
  }
  return uniqueSorted(remoteAssets)
}

async function readRemoteGalleryAssets(artifactIndex) {
  const remoteAssets = []
  for (const locale of LOCALES) {
    const relativePath = `${locale}/gallery.html`
    if (!artifactIndex.has(relativePath)) continue
    const html = await artifactIndex.readText(relativePath)
    remoteAssets.push(...extractResolvedRemoteMediaAssets(html))
  }
  return uniqueSorted(remoteAssets)
}

async function collectShellEntries(artifactIndex, files) {
  const missing = files.filter((relativePath) => !artifactIndex.has(relativePath))
  if (missing.length > 0) {
    throw new Error(`[postbuild-offline] missing essential shell file(s): ${missing.join(', ')}`)
  }

  const referencedAssets = []
  for (const relativePath of files.filter((file) => file.endsWith('.html'))) {
    const html = await artifactIndex.readText(relativePath)
    referencedAssets.push(
      ...extractDocumentAssetReferences(html).filter((assetPath) => artifactIndex.has(assetPath)),
    )
  }

  return uniqueSorted([...files, ...referencedAssets].map(routeUrlFromOutFile))
}

export async function deriveInstallShell(artifactIndex) {
  return uniqueSorted([
    '/offline-manifest.json',
    ...(await collectShellEntries(artifactIndex, ESSENTIAL_SHELL_FILES)),
  ])
}

export async function deriveLocaleShells(artifactIndex) {
  const entries = await Promise.all(
    LOCALES.map(async (locale) => [
      locale,
      await collectShellEntries(artifactIndex, localeShellFiles(locale)),
    ]),
  )
  return Object.fromEntries(entries)
}

function stripOfflineManifestVersion(html) {
  const metaPattern = new RegExp(
    `[ \\t]*<meta\\s+name=["']${OFFLINE_MANIFEST_VERSION_META}["'][^>]*>\\r?\\n?`,
    'gi',
  )
  return html.replace(metaPattern, '')
}

export function pageVersionForHtml(relativePath, html) {
  return hashRecord({
    relativePath: toPosix(relativePath),
    html: stripOfflineManifestVersion(html),
  })
}

export async function buildPageVersions(relativeFiles, artifactIndex) {
  const htmlFiles = relativeFiles
    .filter((relativePath) => relativePath.endsWith('.html'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const entries = new Array(htmlFiles.length)

  await mapWithConcurrency(htmlFiles, htmlFileConcurrency(), async (relativePath, index) => {
    const html = await artifactIndex.readText(relativePath)
    entries[index] = [routeUrlFromOutFile(relativePath), pageVersionForHtml(relativePath, html)]
  })

  return Object.fromEntries(entries)
}

function buildManifestVersion({
  appVersion,
  shell,
  localeShells,
  runtimeAssets,
  remoteAssets,
  pageVersions,
}) {
  return hashRecord({
    swSchemaVersion: SW_SCHEMA_VERSION,
    appVersion,
    shell,
    localeShells,
    runtimeAssets,
    remoteAssets,
    pageVersions,
  })
}

function injectOfflineManifestVersion(html, version) {
  const metaTag = `<meta name="${OFFLINE_MANIFEST_VERSION_META}" content="${version}">`
  const metaPattern = new RegExp(`<meta\\s+name=["']${OFFLINE_MANIFEST_VERSION_META}["'][^>]*>`, 'i')

  if (metaPattern.test(html)) {
    return html.replace(metaPattern, metaTag)
  }

  if (html.includes('</head>')) {
    return html.replace('</head>', `  ${metaTag}\n</head>`)
  }

  return html
}

async function writeOfflineManifestVersion(relativeFiles, version, artifactIndex) {
  const htmlFiles = relativeFiles
    .filter((relativePath) => relativePath.endsWith('.html'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))

  await mapWithConcurrency(htmlFiles, htmlFileConcurrency(), async (relativePath) => {
    const html = await artifactIndex.readText(relativePath)
    const nextHtml = injectOfflineManifestVersion(html, version)
    if (nextHtml !== html) {
      await artifactIndex.write(relativePath, nextHtml)
    }
  })
}

export async function generateOfflineArtifacts({ outDir = OUT_DIR, artifactIndex } = {}) {
  try {
    await fs.access(outDir)
  } catch {
    return { skipped: true }
  }

  const index = artifactIndex ?? (await createArtifactIndex(outDir))
  if (path.resolve(index.root) !== path.resolve(outDir)) {
    throw new Error('[postbuild-offline] artifact index root does not match outDir')
  }
  await Promise.all([
    removeCdnBackedExportAssets(outDir, index),
    pruneBuildOnlyExportAssets(outDir, index),
  ])
  const relativeFiles = index.files()
  const [appVersion, remoteAssets, pageVersions, shell, localeShells] = await Promise.all([
    readAppVersion(),
    readRemoteGalleryAssets(index),
    buildPageVersions(relativeFiles, index),
    deriveInstallShell(index),
    deriveLocaleShells(index),
  ])
  const runtimeAssets = uniqueSorted(relativeFiles.filter(isRuntimeAsset).map(routeUrlFromOutFile))

  const locales = {}
  for (const locale of LOCALES) {
    locales[locale] = uniqueSorted(
      relativeFiles.filter((relativePath) => isLocaleOfflineFile(relativePath, locale)).map(routeUrlFromOutFile),
    )
  }

  const manifestVersion = buildManifestVersion({
    appVersion,
    shell,
    localeShells,
    runtimeAssets,
    remoteAssets,
    pageVersions,
  })

  const manifest = {
    version: manifestVersion,
    defaultLocale: DEFAULT_LOCALE,
    locales,
    localeShells,
    shared: {
      shell,
      runtimeAssets,
      remoteAssets,
      pageVersions,
    },
  }

  await index.write('offline-manifest.json', `${JSON.stringify(manifest)}\n`)
  await writeOfflineManifestVersion(relativeFiles, manifest.version, index)
  await index.write('sw.js', buildServiceWorkerSource(manifest))

  return {
    skipped: false,
    manifest,
    inventoryMetrics: index.metrics(),
  }
}

async function main() {
  const result = await generateOfflineArtifacts()
  if (result.skipped) {
    console.warn(`[postbuild-offline] skip: ${OUT_DIR} does not exist`)
    return
  }

  console.log(
    `[postbuild-offline] wrote offline-manifest.json and sw.js for ${LOCALES.length} locales ` +
      `(install shell ${result.manifest.shared.shell.length}/${result.manifest.shared.runtimeAssets.length} runtime assets)`,
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error('[postbuild-offline] failed:', error)
    process.exit(1)
  })
}
