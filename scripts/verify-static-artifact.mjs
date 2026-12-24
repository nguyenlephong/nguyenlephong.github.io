#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { verifyPageCsp } from './lib/content-security-policy.mjs'
import { mapWithConcurrency } from './lib/map-with-concurrency.mjs'
import {
  attributesFromTag,
  collectTags,
  relativeArtifactPath,
  artifactPathFromUrl,
} from './lib/artifact-html.mjs'
import {
  PUBLIC_TEXT_EXTENSIONS,
  PRIVATE_QUERY_URL_SCAN_EXTENSIONS,
  forbiddenPublicRouteSegment,
  inspectForbiddenPublicRouteReferences,
  buildUnpublishedContentLookup,
  inspectUnpublishedContentReferences,
  inspectSecrets,
  inspectPrivateQueryUrls,
  shouldScanSecrets,
} from './lib/artifact-privacy.mjs'
import {
  SOCIAL_IMAGE_CONSUMER_EXTENSIONS,
  inspectRouteSocialImageTargets,
  verifyRobots,
  collectHtmlMetadata,
  loadRemoteSocialImageContract,
  verifyLocalSocialImages,
  verifyContentHubSocialMetadata,
  verifyStudioHtmlContracts,
  verifyAdminPage,
  verifyLocaleSwitchTargets,
  verifySitemap,
} from './lib/artifact-seo.mjs'

export { decodeXml } from './lib/artifact-html.mjs'

const DEFAULT_CONFIG = 'config/static-artifact-budgets.json'

const DEFAULT_OUTPUT_DIRECTORY = 'out'

const TOP_RESULT_COUNT = 5

const DEFAULT_SECRET_SCAN_CONCURRENCY = 8

function walkFiles(directory, failures, result = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = path.join(directory, entry.name)
    if (entry.isSymbolicLink()) {
      failures.push(`Artifact contains unsupported symbolic link: ${absolutePath}`)
      continue
    }
    if (entry.isDirectory()) {
      walkFiles(absolutePath, failures, result)
      continue
    }
    if (entry.isFile()) result.push(absolutePath)
  }
  return result
}

function topLargest(entries) {
  return [...entries].sort((left, right) => right.bytes - left.bytes).slice(0, TOP_RESULT_COUNT)
}

function addLimitFailure(failures, label, actual, limit) {
  if (actual > limit) {
    failures.push(`${label} is ${actual.toLocaleString('en-US')}; limit is ${limit.toLocaleString('en-US')}`)
  }
}

function collectRouteAssets(html, outDir, siteOrigin, extension, failures) {
  const references = new Set()

  if (extension === '.js') {
    for (const tag of collectTags(html, 'script')) {
      const source = attributesFromTag(tag).get('src')
      if (source && new URL(source, siteOrigin).pathname.endsWith(extension)) references.add(source)
    }
  } else {
    for (const tag of collectTags(html, 'link')) {
      const attributes = attributesFromTag(tag)
      if (attributes.get('rel')?.toLowerCase() !== 'stylesheet') continue
      const href = attributes.get('href')
      if (href && new URL(href, siteOrigin).pathname.endsWith(extension)) references.add(href)
    }
  }

  let bytes = 0
  for (const reference of references) {
    const referenceUrl = new URL(reference, siteOrigin)
    if (referenceUrl.origin !== siteOrigin) continue
    const assetPath = artifactPathFromUrl(reference, siteOrigin, outDir)
    if (!assetPath || !existsSync(assetPath)) {
      failures.push(`HTML references missing local asset: ${reference}`)
      continue
    }
    bytes += statSync(assetPath).size
  }
  return bytes
}

function inspectHtml({ absolutePath, html, outDir, siteOrigin, limits, failures }) {
  const relativePath = relativeArtifactPath(outDir, absolutePath)
  const routeJavaScriptBytes = collectRouteAssets(html, outDir, siteOrigin, '.js', failures)
  const routeCssBytes = collectRouteAssets(html, outDir, siteOrigin, '.css', failures)

  addLimitFailure(
    failures,
    `Route JavaScript referenced by ${relativePath}`,
    routeJavaScriptBytes,
    limits.maxRouteJavaScriptBytes,
  )
  addLimitFailure(
    failures,
    `Route CSS referenced by ${relativePath}`,
    routeCssBytes,
    limits.maxRouteCssBytes,
  )

  return { path: relativePath, routeJavaScriptBytes, routeCssBytes }
}

const LIMIT_KEYS = [
  'totalBytes',
  'fileCount',
  'maxHtmlBytes',
  'maxJavaScriptBytes',
  'maxCssBytes',
  'maxRouteJavaScriptBytes',
  'maxRouteCssBytes',
]

function loadConfig(rootDir, configPath) {
  const absoluteConfigPath = path.resolve(rootDir, configPath)
  const config = JSON.parse(readFileSync(absoluteConfigPath, 'utf8'))
  if (config.schemaVersion !== 1) throw new Error(`Unsupported artifact budget schema: ${config.schemaVersion}`)
  if (config.outputDirectory !== DEFAULT_OUTPUT_DIRECTORY) {
    throw new Error(
      `Artifact budget config must verify ${DEFAULT_OUTPUT_DIRECTORY}; received ${config.outputDirectory}`,
    )
  }
  // A missing budget would compare against undefined and always pass.
  const missing = LIMIT_KEYS.filter((key) => !Number.isInteger(config.limits?.[key]))
  if (missing.length) throw new Error(`Artifact budget config is missing limits: ${missing.join(', ')}`)
  if (!config.routeAssetSamples?.length) throw new Error('Artifact budget config has no routeAssetSamples')
  return config
}

export async function verifyStaticArtifact({
  rootDir = process.cwd(),
  configPath = DEFAULT_CONFIG,
} = {}) {
  const config = loadConfig(rootDir, configPath)
  const outDir = path.resolve(rootDir, DEFAULT_OUTPUT_DIRECTORY)
  const siteOrigin = new URL(config.siteOrigin).origin
  const limits = config.limits
  const failures = []

  if (!existsSync(outDir)) throw new Error(`Missing static export directory: ${outDir}`)

  const files = walkFiles(outDir, failures)
  const extensionEntries = { '.html': [], '.js': [], '.css': [] }
  const routeEntries = []
  const secretMatches = []
  const privateQueryUrlMatches = []
  const forbiddenRouteMatches = []
  const forbiddenRouteReferenceMatches = []
  const unpublishedContentReferenceMatches = []
  const secretExtensions = new Set([
    ...PUBLIC_TEXT_EXTENSIONS,
    ...(config.additionalSecretScanExtensions ?? config.secretScanExtensions ?? []),
  ])
  const htmlMetadataByPath = new Map()
  const textFiles = []
  const remotePublication = await loadRemoteSocialImageContract(rootDir)
  const unpublishedContentLookup = buildUnpublishedContentLookup(
    remotePublication.unpublishedContent,
  )
  let totalBytes = 0

  for (const absolutePath of files) {
    const stat = statSync(absolutePath)
    const relativePath = relativeArtifactPath(outDir, absolutePath)
    const extension = path.extname(relativePath).toLowerCase()
    totalBytes += stat.size

    const forbiddenRoute = forbiddenPublicRouteSegment(relativePath)
    if (forbiddenRoute) {
      forbiddenRouteMatches.push({ path: relativePath, segment: forbiddenRoute })
      failures.push(
        'Forbidden private route segment "' +
          forbiddenRoute +
          '" is present in public artifact: ' +
          relativePath,
      )
    }

    if (extensionEntries[extension]) extensionEntries[extension].push({ path: relativePath, bytes: stat.size })

    if (shouldScanSecrets(relativePath, extension, secretExtensions)) {
      textFiles.push({ absolutePath, extension, relativePath })
    }
  }

  const secretScanConcurrency = Math.max(
    1,
    Math.floor(config.secretScanConcurrency ?? DEFAULT_SECRET_SCAN_CONCURRENCY),
  )
  await mapWithConcurrency(textFiles, secretScanConcurrency, async (entry) => {
    const content = await readFile(entry.absolutePath, 'utf8')
    inspectSecrets(content, entry.relativePath, failures, secretMatches)
    inspectForbiddenPublicRouteReferences(
      content,
      entry.relativePath,
      failures,
      forbiddenRouteReferenceMatches,
    )
    inspectUnpublishedContentReferences(
      content,
      entry.relativePath,
      unpublishedContentLookup,
      failures,
      unpublishedContentReferenceMatches,
    )
    if (PRIVATE_QUERY_URL_SCAN_EXTENSIONS.has(entry.extension)) {
      inspectPrivateQueryUrls(
        content,
        entry.relativePath,
        failures,
        privateQueryUrlMatches,
      )
    }
    if (SOCIAL_IMAGE_CONSUMER_EXTENSIONS.has(entry.extension)) {
      inspectRouteSocialImageTargets(
        content,
        entry.extension,
        entry.relativePath,
        outDir,
        siteOrigin,
        failures,
      )
    }
    if (entry.extension === '.html' || entry.extension === '.htm') {
      // Plain files such as the Search Console token have no <head> and carry no policy.
      if (/<head[\s>]/i.test(content)) {
        for (const problem of verifyPageCsp(content)) failures.push(`CSP ${entry.relativePath}: ${problem}`)
      }
      htmlMetadataByPath.set(
        entry.relativePath,
        collectHtmlMetadata({ absolutePath: entry.absolutePath, html: content, outDir }),
      )
    }
  })

  for (const relativePath of config.routeAssetSamples) {
    const absolutePath = path.join(outDir, relativePath)
    if (!existsSync(absolutePath)) {
      failures.push(`Missing configured route asset sample: ${relativePath}`)
      continue
    }
    const html = readFileSync(absolutePath, 'utf8')
    routeEntries.push(inspectHtml({ absolutePath, html, outDir, siteOrigin, limits, failures }))
  }

  addLimitFailure(failures, 'Artifact bytes', totalBytes, limits.totalBytes)
  addLimitFailure(failures, 'Artifact file count', files.length, limits.fileCount)

  const largestHtml = topLargest(extensionEntries['.html'])
  const largestJavaScript = topLargest(extensionEntries['.js'])
  const largestCss = topLargest(extensionEntries['.css'])
  if (largestHtml[0]) addLimitFailure(failures, `Largest HTML (${largestHtml[0].path})`, largestHtml[0].bytes, limits.maxHtmlBytes)
  if (largestJavaScript[0]) {
    addLimitFailure(
      failures,
      `Largest JavaScript (${largestJavaScript[0].path})`,
      largestJavaScript[0].bytes,
      limits.maxJavaScriptBytes,
    )
  }
  if (largestCss[0]) addLimitFailure(failures, `Largest CSS (${largestCss[0].path})`, largestCss[0].bytes, limits.maxCssBytes)

  verifyRobots({ outDir, siteOrigin, failures })
  const localSocialImageCount = verifyLocalSocialImages({
    htmlMetadataByPath,
    outDir,
    siteOrigin,
    remotePublication,
    failures,
  })
  verifyStudioHtmlContracts({ htmlMetadataByPath, siteOrigin, failures })
  verifyAdminPage({ htmlMetadataByPath, failures })
  verifyLocaleSwitchTargets({ htmlMetadataByPath, locales: config.seo?.locales, failures })
  verifyContentHubSocialMetadata({
    htmlMetadataByPath,
    siteOrigin,
    failures,
  })
  const seo = verifySitemap({
    outDir,
    siteOrigin,
    seoConfig: config.seo,
    failures,
    htmlMetadataByPath,
  })

  const report = {
    artifact: {
      outputDirectory: DEFAULT_OUTPUT_DIRECTORY,
      totalBytes,
      fileCount: files.length,
      limits,
      largestHtml,
      largestJavaScript,
      largestCss,
      largestRouteJavaScript: topLargest(
        routeEntries.map((entry) => ({ path: entry.path, bytes: entry.routeJavaScriptBytes })),
      ),
      largestRouteCss: topLargest(routeEntries.map((entry) => ({ path: entry.path, bytes: entry.routeCssBytes }))),
    },
    seo: { ...seo, localSocialImageCount },
    secrets: {
      scannedTextFiles: textFiles.length,
      scanConcurrency: secretScanConcurrency,
      matches: secretMatches,
      privateQueryUrlMatches,
    },
    privacy: {
      forbiddenRouteMatches,
      forbiddenRouteReferenceMatches: forbiddenRouteReferenceMatches.sort((left, right) =>
        left.path.localeCompare(right.path),
      ),
      unpublishedContentReferenceMatches: unpublishedContentReferenceMatches.sort((left, right) =>
        left.path.localeCompare(right.path) || left.slug.localeCompare(right.slug),
      ),
    },
    failures,
    warnings: [],
  }

  for (const [label, actual, limit] of [
    ['artifact bytes', totalBytes, limits.totalBytes],
    ['artifact files', files.length, limits.fileCount],
  ]) {
    const percentage = (actual / limit) * 100
    if (percentage >= config.warnAtPercent && actual <= limit) {
      report.warnings.push(`${label} uses ${percentage.toFixed(1)}% of its configured limit`)
    }
  }

  return report
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KiB', 'MiB', 'GiB']
  let value = bytes
  let unit = -1
  do {
    value /= 1024
    unit += 1
  } while (value >= 1024 && unit < units.length - 1)
  return `${value.toFixed(1)} ${units[unit]}`
}

function printReport(report) {
  const { artifact, seo, secrets, failures, warnings } = report
  console.log(
    `[artifact] ${artifact.fileCount.toLocaleString('en-US')} files / ${formatBytes(artifact.totalBytes)} ` +
      `(limits: ${artifact.limits.fileCount.toLocaleString('en-US')} files / ${formatBytes(artifact.limits.totalBytes)})`,
  )
  for (const [label, entries] of [
    ['HTML', artifact.largestHtml],
    ['JavaScript', artifact.largestJavaScript],
    ['CSS', artifact.largestCss],
    ['route JavaScript', artifact.largestRouteJavaScript],
    ['route CSS', artifact.largestRouteCss],
  ]) {
    const largest = entries[0]
    if (largest) console.log(`[artifact] largest ${label}: ${formatBytes(largest.bytes)} (${largest.path})`)
  }
  console.log(`[seo] ${seo.urlCount.toLocaleString('en-US')} sitemap URLs verified against exported canonicals`)
  console.log(
    `[seo] ${seo.focusedStaticPageCount.toLocaleString('en-US')} focused static-page locale URLs verified`,
  )
  console.log(
    `[secrets] scanned ${secrets.scannedTextFiles.toLocaleString('en-US')} public text files ` +
      `(concurrency ${secrets.scanConcurrency})`,
  )
  for (const warning of warnings) console.warn(`[warning] ${warning}`)

  if (failures.length > 0) {
    console.error(`[verify-static-artifact] failed with ${failures.length} issue(s):`)
    for (const failure of failures) console.error(`- ${failure}`)
    return false
  }

  console.log('[verify-static-artifact] passed')
  return true
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCli) {
  try {
    const report = await verifyStaticArtifact()
    if (!printReport(report)) process.exitCode = 1
  } catch (error) {
    console.error(`[verify-static-artifact] ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
