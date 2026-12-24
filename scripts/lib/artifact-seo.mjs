// Static artifact gate: robots, sitemap, HTML metadata and social image contracts.
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import {
  articleOgPublicationInventory,
  loadMediaPublicationContract,
} from './media-publication-contract.mjs'
import { visitConsumerUrls } from './consumer-url-tokens.mjs'
import {
  decodeXml,
  attributesFromTag,
  collectTags,
  collectElementTexts,
  normalizeUrl,
  relativeArtifactPath,
  artifactPathFromUrl,
} from './artifact-html.mjs'
import { localeSwitchPath } from '../../src/lib/content/locale-navigation.ts'

export const SOCIAL_IMAGE_CONSUMER_EXTENSIONS = new Set([
  '.css',
  '.htm',
  '.html',
  '.json',
  '.rsc',
  '.txt',
  '.webmanifest',
])

const ROUTE_SOCIAL_IMAGE_BASENAME_PATTERN =
  /^(?:opengraph-image|twitter-image)(?:-[a-z0-9]+)?(?:\.png)?$/i

const LOCALIZED_PAGE_SCHEMA_CONTRACTS = new Map([
  ['about', { fragment: 'aboutpage', schemaTypes: new Set(['AboutPage']) }],
  ['apps', { fragment: 'itemlist', schemaTypes: new Set(['ItemList']) }],
  ['gallery', { fragment: 'gallery', schemaTypes: new Set(['ImageGallery']) }],
  ['studio', { fragment: 'studio', schemaTypes: new Set(['CollectionPage']) }],
  ['studio/checklists', { fragment: 'webpage', schemaTypes: new Set(['WebPage']) }],
  ['studio/system-maps', { fragment: 'webpage', schemaTypes: new Set(['WebPage']) }],
  ['studio/ai-setup', { fragment: 'webpage', schemaTypes: new Set(['WebPage']) }],
])

export const SEO_OG_LOCALES = new Map([
  ['en', 'en_US'],
  ['vi', 'vi_VN'],
  ['zh', 'zh_CN'],
  ['ja', 'ja_JP'],
  ['ko', 'ko_KR'],
  ['fr', 'fr_FR'],
])

const PERSON_SCHEMA_TYPES = new Set(['Person'])

const SITE_OWNER_NAME = 'Nguyen Le Phong'

function isPagedArchiveUrl(value) {
  try {
    return /\/page\/\d+\/?$/.test(new URL(value).pathname)
  } catch {
    return false
  }
}

const SOCIAL_IMAGE_SIGNATURES = new Map([
  ['.png', (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ['.jpg', (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff],
  ['.jpeg', (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff],
  ['.gif', (bytes) => ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii'))],
  [
    '.webp',
    (bytes) =>
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP',
  ],
  [
    '.avif',
    (bytes) =>
      bytes.subarray(4, 8).toString('ascii') === 'ftyp' &&
      /^(?:avif|avis)$/.test(bytes.subarray(8, 12).toString('ascii')),
  ],
])

function htmlPathFromPageUrl(value, siteOrigin, outDir) {
  const routePath = artifactPathFromUrl(value, siteOrigin, outDir)
  if (!routePath) return null

  const candidates = []
  if (path.extname(routePath)) candidates.push(routePath)
  else {
    candidates.push(`${routePath}.html`)
    candidates.push(path.join(routePath, 'index.html'))
  }

  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0]
}

export function inspectRouteSocialImageTargets(
  content,
  extension,
  relativePath,
  outDir,
  siteOrigin,
  failures,
) {
  const seen = new Set()

  visitConsumerUrls(content, extension, (reference) => {
    const decodedReference = reference.replaceAll('\\/', '/')
    const absolute = /^https?:\/\//i.test(decodedReference)
    if (!absolute && (!decodedReference.startsWith('/') || decodedReference.startsWith('//'))) {
      return
    }
    let url
    try {
      url = new URL(decodedReference, siteOrigin)
    } catch {
      return
    }
    let basename
    try {
      basename = decodeURIComponent(path.posix.basename(url.pathname)).normalize('NFC')
    } catch {
      return
    }
    if (
      url.origin !== siteOrigin ||
      !ROUTE_SOCIAL_IMAGE_BASENAME_PATTERN.test(basename) ||
      seen.has(url.pathname)
    ) {
      return
    }
    seen.add(url.pathname)

    const artifactPath = artifactPathFromUrl(url.href, siteOrigin, outDir)
    if (!artifactPath || !existsSync(artifactPath) || !statSync(artifactPath).isFile()) {
      failures.push(
        `${relativePath} social image consumer references a missing local image: ${url.pathname}`,
      )
    }
  })
}

export function verifyRobots({ outDir, siteOrigin, failures }) {
  const robotsPath = path.join(outDir, 'robots.txt')
  if (!existsSync(robotsPath)) {
    failures.push('Missing robots.txt')
    return
  }

  const robots = readFileSync(robotsPath, 'utf8')
  if (!/^Allow:\s*\/\s*$/im.test(robots)) failures.push('robots.txt must explicitly allow the site root')
  if (/^Disallow:\s*\/\s*$/im.test(robots)) failures.push('robots.txt blocks the entire site')
  if (!robots.includes(`Sitemap: ${siteOrigin}/sitemap.xml`)) {
    failures.push(`robots.txt must advertise ${siteOrigin}/sitemap.xml`)
  }
}

function findMetaContent(html, name) {
  for (const tag of collectTags(html, 'meta')) {
    const attributes = attributesFromTag(tag)
    if (attributes.get('name')?.toLowerCase() === name) return attributes.get('content') ?? ''
  }
  return null
}

function collectJsonLd(html) {
  const values = []
  const errors = []
  const pattern = /<script\b[^>]*>([\s\S]*?)<\/script>/gi

  for (const match of html.matchAll(pattern)) {
    const openingTag = match[0].slice(0, match[0].indexOf('>') + 1)
    const attributes = attributesFromTag(openingTag)
    if (attributes.get('type')?.toLowerCase() !== 'application/ld+json') continue

    try {
      values.push(JSON.parse(match[1].trim()))
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error))
    }
  }

  return { values, errors }
}

function flattenJsonLd(values) {
  const flattened = []
  const visit = (value) => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item)
      return
    }
    if (!value || typeof value !== 'object') return
    flattened.push(value)
    if (Array.isArray(value['@graph'])) visit(value['@graph'])
  }
  visit(values)
  return flattened
}

function pageUrlFromArtifactPath(relativePath, siteOrigin) {
  const normalizedPath = relativePath.split(path.sep).join('/')
  let route
  if (normalizedPath === 'index.html') route = ''
  else if (normalizedPath.endsWith('/index.html')) route = normalizedPath.slice(0, -'/index.html'.length)
  else if (normalizedPath.endsWith('.html')) route = normalizedPath.slice(0, -'.html'.length)
  else return null
  return normalizeUrl(`${siteOrigin}/${route}`)
}

function isLocalizedArticleUrl(value) {
  const segments = new URL(value).pathname.split('/').filter(Boolean)
  return (
    (segments.length === 3 && segments[1] === 'notes' && !['page', 'topics'].includes(segments[2])) ||
    (segments.length === 4 && segments[1] === 'blog' && !['page', 'series'].includes(segments[2]))
  )
}

function isContentHubPageUrl(value) {
  const segments = new URL(value).pathname.split('/').filter(Boolean)
  const baseHub =
    (segments[1] === 'blog' && segments[2] === 'series') ||
    (segments[1] === 'notes' && segments[2] === 'topics')
  if (!baseHub || !segments[3]) return false
  return (
    segments.length === 4 || (segments.length === 6 && segments[4] === 'page' && /^\d+$/.test(segments[5]))
  )
}

function schemaHasType(value, expectedTypes) {
  const types = Array.isArray(value?.['@type']) ? value['@type'] : [value?.['@type']]
  return types.some((type) => expectedTypes.has(type))
}

function normalizedLanguageMap(entries) {
  const normalized = new Map()
  for (const [language, value] of Object.entries(entries)) {
    try {
      normalized.set(language, normalizeUrl(value))
    } catch {
      normalized.set(language, value)
    }
  }
  return normalized
}

function sameLanguageMap(left, right) {
  if (left.size !== right.size) return false
  for (const [language, value] of left) {
    if (right.get(language) !== value) return false
  }
  return true
}

/** The marker the header language switcher reads: which locales have this page, and where the others go. */
function collectContentLocaleRoute(html) {
  const tag = html.match(/<[^>]*\bdata-content-locales="[^"]*"[^>]*>/)?.[0]
  if (!tag) return null
  const attributes = attributesFromTag(tag)
  return {
    availableLocales: attributes.get('data-content-locales').split(/\s+/).filter(Boolean),
    fallbackPath: attributes.get('data-content-locale-fallback'),
  }
}

export function collectHtmlMetadata({ absolutePath, html, outDir }) {
  const canonicalUrls = []
  const alternateLanguages = {}
  for (const tag of collectTags(html, 'link')) {
    const attributes = attributesFromTag(tag)
    const relation = attributes.get('rel')?.toLowerCase()
    const href = attributes.get('href')
    if (relation === 'canonical' && href) canonicalUrls.push(href)
    if (relation === 'alternate' && href && attributes.get('hreflang')) {
      alternateLanguages[attributes.get('hreflang')] = href
    }
  }

  const htmlTag = collectTags(html, 'html')[0]
  const mainLanguages = collectTags(html, 'main').map(
    (tag) => attributesFromTag(tag).get('lang')?.trim() ?? '',
  )
  const headingLanguages = collectTags(html, 'h1').map(
    (tag) => attributesFromTag(tag).get('lang')?.trim() ?? '',
  )
  const headingTexts = collectElementTexts(html, 'h1')
  const metaAttributes = collectTags(html, 'meta').map(attributesFromTag)
  const metaValues = (attribute, value) =>
    metaAttributes
      .filter((attributes) => attributes.get(attribute)?.toLowerCase() === value)
      .map((attributes) => attributes.get('content')?.trim() ?? '')
      .filter(Boolean)
  const descriptions = metaValues('name', 'description')
  const keywordMetaCount = metaAttributes.filter(
    (attributes) => attributes.get('name')?.toLowerCase() === 'keywords',
  ).length
  const googleBotRobots = findMetaContent(html, 'googlebot')?.toLowerCase() ?? ''
  const openGraphTitles = metaValues('property', 'og:title')
  const openGraphDescriptions = metaValues('property', 'og:description')
  const openGraphLocales = metaValues('property', 'og:locale')
  const alternateOpenGraphLocales = metaValues('property', 'og:locale:alternate')
  const twitterTitles = metaValues('name', 'twitter:title')
  const twitterDescriptions = metaValues('name', 'twitter:description')
  const openGraphImages = metaAttributes
    .filter((attributes) => attributes.get('property')?.toLowerCase() === 'og:image')
    .map((attributes) => attributes.get('content')?.trim() ?? '')
    .filter(Boolean)
  const openGraphUrls = metaAttributes
    .filter((attributes) => attributes.get('property')?.toLowerCase() === 'og:url')
    .map((attributes) => attributes.get('content')?.trim() ?? '')
    .filter(Boolean)
  const twitterImages = metaAttributes
    .filter((attributes) => attributes.get('name')?.toLowerCase() === 'twitter:image')
    .map((attributes) => attributes.get('content')?.trim() ?? '')
    .filter(Boolean)
  const metaRefreshTargets = metaAttributes
    .filter((attributes) => attributes.get('http-equiv')?.toLowerCase() === 'refresh')
    .map(
      (attributes) =>
        attributes
          .get('content')
          ?.match(/^\s*\d+\s*;\s*url=(.+)\s*$/i)?.[1]
          ?.trim() ?? '',
    )
    .filter(Boolean)
  const jsonLd = collectJsonLd(html)
  const studioModuleLinks = collectTags(html, 'a')
    .map(attributesFromTag)
    .filter((attributes) => attributes.has('data-studio-module-link'))
    .map((attributes) => ({
      id: attributes.get('data-studio-module-link') ?? '',
      href: attributes.get('href') ?? '',
    }))
  return {
    absolutePath,
    relativePath: relativeArtifactPath(outDir, absolutePath),
    canonicalUrls,
    alternateLanguages,
    alternateOpenGraphLocales,
    contentLocaleRoute: collectContentLocaleRoute(html),
    description: descriptions[0] ?? '',
    descriptions,
    hasContentLocaleFallback: /data-content-locale-fallback=["']true["']/i.test(html),
    hasContentLocaleRedirect: /data-content-locale-redirect=["']true["']/i.test(html),
    hasTitle: /<title>\s*[^<][\s\S]*?<\/title>/i.test(html),
    googleBotNofollow: googleBotRobots.includes('nofollow'),
    googleBotNoindex: googleBotRobots.includes('noindex'),
    hasGoogleBotRobots: googleBotRobots.length > 0,
    headingLanguages,
    headingTexts,
    isDocument: Boolean(htmlTag),
    jsonLdErrors: jsonLd.errors,
    jsonLdObjects: flattenJsonLd(jsonLd.values),
    language: htmlTag ? attributesFromTag(htmlTag).get('lang')?.trim() ?? '' : '',
    mainLanguages,
    metaRefreshTargets,
    nofollow: findMetaContent(html, 'robots')?.toLowerCase().includes('nofollow') ?? false,
    noindex: findMetaContent(html, 'robots')?.toLowerCase().includes('noindex') ?? false,
    openGraphDescriptions,
    openGraphImage: openGraphImages[0] ?? '',
    openGraphImages,
    openGraphLocales,
    openGraphTitles,
    openGraphUrls,
    title: collectElementTexts(html, 'title')[0] ?? '',
    titles: collectElementTexts(html, 'title'),
    twitterDescriptions,
    twitterImage: twitterImages[0] ?? '',
    twitterImages,
    twitterTitles,
    keywordMetaCount,
    studioHeadingCount: collectTags(html, 'h1').length,
    studioModuleLinks,
    hasStudioStaticOverview: /data-studio-static-overview=["']true["']/i.test(html),
  }
}

function normalizeAbsolutePageIdentity(value) {
  if (typeof value !== 'string' || value.trim() === '') return null
  try {
    return normalizeUrl(value)
  } catch {
    return null
  }
}

function safeStableIdentityUrl(value) {
  if (typeof value !== 'string' || value === '' || value !== value.trim()) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.search !== '') {
      return null
    }
    return url
  } catch {
    return null
  }
}

function verifyArticleAuthorContracts({ article, metadata, siteOrigin, failures }) {
  if (!Object.hasOwn(article, 'author')) return

  const authors = Array.isArray(article.author) ? article.author : [article.author]
  const explicitEmptyAuthor =
    authors.length === 0 ||
    article.author === null ||
    article.author === false ||
    article.author === '' ||
    (typeof article.author === 'object' &&
      !Array.isArray(article.author) &&
      Object.keys(article.author).length === 0)
  if (explicitEmptyAuthor) {
    failures.push(`${metadata.relativePath} Article author property must contain at least one named Person`)
    return
  }

  const expectedOwnerId = `${siteOrigin}/#person`
  // The CV page (ProfilePage); `/` is only a redirect stub.
  const expectedOwnerUrl = `${siteOrigin}/en`
  for (const author of authors) {
    const name = typeof author?.name === 'string' ? author.name.trim() : ''
    if (!author || !schemaHasType(author, PERSON_SCHEMA_TYPES) || !name) {
      failures.push(`${metadata.relativePath} Article author must be a Person with a non-empty name`)
      continue
    }

    const identities = new Map()
    for (const property of ['url', '@id']) {
      if (!Object.hasOwn(author, property)) continue
      const identity = safeStableIdentityUrl(author[property])
      if (!identity) {
        failures.push(
          `${metadata.relativePath} Article author ${property} must be a safe stable absolute HTTPS identity`,
        )
      }
      identities.set(property, identity)
    }

    if (name === SITE_OWNER_NAME) {
      if (author['@id'] !== expectedOwnerId || author.url !== expectedOwnerUrl) {
        failures.push(
          `${metadata.relativePath} site owner Article author must use ${expectedOwnerId} and ${expectedOwnerUrl}`,
        )
      }
      continue
    }

    const authorId = identities.get('@id')
    const authorUrl = identities.get('url')
    const claimsOwnerId =
      authorId?.origin === siteOrigin && authorId.pathname === '/' && authorId.hash === '#person'
    const claimsOwnerUrl =
      authorUrl?.origin === siteOrigin && ['/', '/en'].includes(authorUrl.pathname)
    if (claimsOwnerId || claimsOwnerUrl) {
      failures.push(
        `${metadata.relativePath} Article author must not claim the site owner identity with another name`,
      )
    }
  }
}

function verifyLocalizedPageIdentityContracts({
  htmlMetadataByPath,
  siteOrigin,
  seoConfig,
  failures,
  locationSet,
  sitemapLanguagesByLocation,
}) {
  const configuredRoutes = new Set(seoConfig?.requiredLocalizedRoutes ?? [])
  const contracts = [...LOCALIZED_PAGE_SCHEMA_CONTRACTS].filter(([route]) =>
    configuredRoutes.has(route),
  )
  if (contracts.length === 0) return 0
  let focusedStaticPageCount = 0

  const configuredLocales = seoConfig?.locales ?? []
  const staticPagePolicies = new Map()
  for (const [route] of contracts) {
    const policy = seoConfig?.staticPageLocalization?.[route]
    if (!policy) continue
    const contentLocales = policy.contentLocales
    const fallbackLocale = policy.fallbackLocale
    const valid =
      Array.isArray(contentLocales) &&
      contentLocales.length > 0 &&
      new Set(contentLocales).size === contentLocales.length &&
      contentLocales.every((locale) => configuredLocales.includes(locale)) &&
      typeof fallbackLocale === 'string' &&
      contentLocales.includes(fallbackLocale)
    if (!valid) {
      failures.push(`Invalid static-page localization policy for ${route}`)
      continue
    }
    staticPagePolicies.set(route, { contentLocales, fallbackLocale })
  }

  const metadataByPageUrl = new Map()
  for (const metadata of htmlMetadataByPath.values()) {
    const pageUrl = pageUrlFromArtifactPath(metadata.relativePath, siteOrigin)
    if (pageUrl) metadataByPageUrl.set(pageUrl, metadata)
  }

  for (const locale of configuredLocales) {
    for (const [route, contract] of contracts) {
      const routePageUrl = normalizeUrl(`${siteOrigin}/${locale}/${route}`)
      const metadata = metadataByPageUrl.get(routePageUrl)
      if (!metadata) {
        failures.push(`Missing emitted HTML for localized ${route} page: ${routePageUrl}`)
        continue
      }

      const policy = staticPagePolicies.get(route)
      if (policy) focusedStaticPageCount += 1
      const authored = !policy || policy.contentLocales.includes(locale)
      const contentLocale = authored ? locale : policy.fallbackLocale
      // Fallback routes are self-canonical noindex pages, so identity is always the route URL.
      const expectedPageUrl = routePageUrl

      if (
        metadata.canonicalUrls.length !== 1 ||
        normalizeAbsolutePageIdentity(metadata.canonicalUrls[0]) !== expectedPageUrl
      ) {
        failures.push(
          `${metadata.relativePath} canonical must match localized page identity: ${expectedPageUrl}`,
        )
      }

      if (
        metadata.openGraphUrls.length !== 1 ||
        normalizeAbsolutePageIdentity(metadata.openGraphUrls[0]) !== expectedPageUrl
      ) {
        failures.push(
          `${metadata.relativePath} og:url must match localized page identity: ${expectedPageUrl}`,
        )
      }

      if (metadata.jsonLdErrors.length > 0) {
        failures.push(`${metadata.relativePath} contains invalid JSON-LD`)
      }
      const pageObjects = metadata.jsonLdObjects.filter((value) =>
        schemaHasType(value, contract.schemaTypes),
      )
      const schemaLabel = [...contract.schemaTypes].join(' or ')
      if (pageObjects.length !== 1) {
        failures.push(
          `${metadata.relativePath} must emit exactly one ${schemaLabel} object; found ${pageObjects.length}`,
        )
      } else {
        const pageObject = pageObjects[0]
        const expectedId = `${expectedPageUrl}#${contract.fragment}`
        if (pageObject['@id'] !== expectedId) {
          failures.push(
            `${metadata.relativePath} ${schemaLabel} @id must match localized page identity: ${expectedId}`,
          )
        }
        if (normalizeAbsolutePageIdentity(pageObject.url) !== expectedPageUrl) {
          failures.push(
            `${metadata.relativePath} ${schemaLabel} url must match localized page identity: ${expectedPageUrl}`,
          )
        }

        if (policy) {
          const parityValues = [
            ['title', metadata.titles, pageObject.name],
            ['description', metadata.descriptions, pageObject.description],
            ['og:title', metadata.openGraphTitles, pageObject.name],
            ['og:description', metadata.openGraphDescriptions, pageObject.description],
            ['twitter:title', metadata.twitterTitles, pageObject.name],
            ['twitter:description', metadata.twitterDescriptions, pageObject.description],
          ]
          for (const [label, values, expected] of parityValues) {
            if (values.length !== 1 || values[0] !== expected) {
              failures.push(
                `${metadata.relativePath} ${label} must exactly match ${schemaLabel} localized copy`,
              )
            }
          }
          if (pageObject.inLanguage !== contentLocale) {
            failures.push(
              `${metadata.relativePath} ${schemaLabel} inLanguage must be ${contentLocale}`,
            )
          }
        }
      }

      if (policy) {
        if (metadata.language !== locale) {
          failures.push(`${metadata.relativePath} document language must remain route locale ${locale}`)
        }
        if (!authored && !metadata.mainLanguages.includes(contentLocale)) {
          failures.push(
            `${metadata.relativePath} fallback content boundary must declare lang=${contentLocale}`,
          )
        }
        if (metadata.keywordMetaCount > 0) {
          failures.push(`${metadata.relativePath} focused static page must not emit meta keywords`)
        }
        if (metadata.noindex === authored) {
          failures.push(
            `${metadata.relativePath} must be ${authored ? 'indexable' : 'noindex'} under the static-page locale policy`,
          )
        }
        if (metadata.nofollow) {
          failures.push(`${metadata.relativePath} static-page locale policy requires follow`)
        }
        if (
          !metadata.hasGoogleBotRobots ||
          metadata.googleBotNoindex !== !authored ||
          metadata.googleBotNofollow
        ) {
          failures.push(
            `${metadata.relativePath} Googlebot robots must match the static-page index/follow policy`,
          )
        }

        const expectedHtmlLanguages = authored
          ? Object.fromEntries([
              ...policy.contentLocales.map((candidate) => [
                candidate,
                `${siteOrigin}/${candidate}/${route}`,
              ]),
              ['x-default', `${siteOrigin}/${policy.fallbackLocale}/${route}`],
            ])
          : {}
        if (
          !sameLanguageMap(
            normalizedLanguageMap(metadata.alternateLanguages),
            normalizedLanguageMap(expectedHtmlLanguages),
          )
        ) {
          failures.push(
            `${metadata.relativePath} hreflang must contain only authored static-page locales`,
          )
        }

        const expectedOgLocale = SEO_OG_LOCALES.get(contentLocale)
        if (
          metadata.openGraphLocales.length !== 1 ||
          metadata.openGraphLocales[0] !== expectedOgLocale
        ) {
          failures.push(`${metadata.relativePath} og:locale must match content locale ${contentLocale}`)
        }
        const expectedAlternateOgLocales = authored
          ? policy.contentLocales
              .filter((candidate) => candidate !== contentLocale)
              .map((candidate) => SEO_OG_LOCALES.get(candidate))
              .sort()
          : []
        if (
          metadata.alternateOpenGraphLocales.slice().sort().join('\n') !==
          expectedAlternateOgLocales.join('\n')
        ) {
          failures.push(
            `${metadata.relativePath} alternate Open Graph locales must contain only authored variants`,
          )
        }

        if (locationSet && sitemapLanguagesByLocation) {
          if (authored) {
            if (!locationSet.has(routePageUrl)) {
              failures.push(`${metadata.relativePath} authored static page is missing from sitemap.xml`)
            }
            const sitemapLanguages = sitemapLanguagesByLocation.get(routePageUrl) ?? new Map()
            if (
              !sameLanguageMap(
                normalizedLanguageMap(expectedHtmlLanguages),
                sitemapLanguages,
              )
            ) {
              failures.push(
                `${metadata.relativePath} HTML and sitemap static-page hreflang clusters do not match`,
              )
            }
          } else if (locationSet.has(routePageUrl)) {
            failures.push(`${metadata.relativePath} fallback static page leaked into sitemap.xml`)
          }
        }
      }

      if (route !== 'studio' && !route.startsWith('studio/')) continue
      // The overview's single-H1 rule lives in verifyStudioHtmlContracts; module pages need it too.
      if (route !== 'studio' && metadata.studioHeadingCount !== 1) {
        failures.push(
          `${metadata.relativePath} Studio module page must contain exactly one H1; found ${metadata.studioHeadingCount}`,
        )
      }
      // Studio has its own card (MEP-64); postbuild-og may dedupe it to any locale's copy.
      for (const [name, value] of [
        ['og:image', metadata.openGraphImage],
        ['twitter:image', metadata.twitterImage],
      ]) {
        if (!isSectionSocialImage(value, siteOrigin, 'studio')) {
          failures.push(
            `${metadata.relativePath} Studio ${name} must resolve to the Studio opengraph-image`,
          )
        }
      }
    }
  }

  return focusedStaticPageCount
}

export async function loadRemoteSocialImageContract(rootDir) {
  const contractPath = path.join(rootDir, 'config/media-publication.json')
  if (!existsSync(contractPath)) {
    return { baseUrl: null, expectedUrls: new Set(), unpublishedContent: [] }
  }

  const contract = await loadMediaPublicationContract(rootDir)
  const inventory = await articleOgPublicationInventory({ rootDir, contract })
  const baseUrl = new URL(contract.liveBaseUrl)
  const expectedUrls = new Set(
    inventory.expected.map(({ publicPath }) =>
      new URL(publicPath.replace(/^\/+/, ''), `${contract.liveBaseUrl}/`).href,
    ),
  )
  return {
    baseUrl,
    expectedUrls,
    unpublishedContent: inventory.known
      .filter((entry) => !entry.published)
      .map(({ slug, surface }) => ({
        slug,
        surface,
      })),
  }
}

function isWithinRemotePublication(url, baseUrl) {
  if (!baseUrl || url.origin !== baseUrl.origin) return false
  const basePath = baseUrl.pathname.replace(/\/+$/, '')
  return url.pathname === basePath || url.pathname.startsWith(`${basePath}/`)
}

export function verifyLocalSocialImages({
  htmlMetadataByPath,
  outDir,
  siteOrigin,
  remotePublication,
  failures,
}) {
  let verified = 0

  for (const metadata of htmlMetadataByPath.values()) {
    for (const [name, value] of [
      ...metadata.openGraphImages.map((image) => ['og:image', image]),
      ...metadata.twitterImages.map((image) => ['twitter:image', image]),
    ]) {
      if (!value) continue

      let url
      try {
        url = new URL(value, siteOrigin)
      } catch {
        failures.push(`${metadata.relativePath} has an invalid ${name} URL`)
        continue
      }
      if (remotePublication.expectedUrls.has(url.href)) continue
      if (isWithinRemotePublication(url, remotePublication.baseUrl)) {
        failures.push(
          `${metadata.relativePath} ${name} is not declared by the media publication contract: ${url.href}`,
        )
        continue
      }
      if (url.origin !== siteOrigin) {
        failures.push(
          `${metadata.relativePath} ${name} remote URL is not declared by the media publication contract: ${url.href}`,
        )
        continue
      }

      const extension = path.extname(url.pathname).toLowerCase()
      const matchesSignature = SOCIAL_IMAGE_SIGNATURES.get(extension)
      if (!matchesSignature) {
        failures.push(
          `${metadata.relativePath} ${name} must use a supported image extension: ${url.pathname}`,
        )
        continue
      }

      const artifactPath = artifactPathFromUrl(url.href, siteOrigin, outDir)
      if (!artifactPath || !existsSync(artifactPath) || !statSync(artifactPath).isFile()) {
        failures.push(`${metadata.relativePath} ${name} references a missing local image: ${url.pathname}`)
        continue
      }

      const signature = readFileSync(artifactPath).subarray(0, 32)
      if (!matchesSignature(signature)) {
        failures.push(
          `${metadata.relativePath} ${name} extension does not match its image signature: ${url.pathname}`,
        )
        continue
      }
      verified += 1
    }
  }

  return verified
}

export function verifyContentHubSocialMetadata({ htmlMetadataByPath, siteOrigin, failures }) {
  for (const metadata of htmlMetadataByPath.values()) {
    const pageUrl = pageUrlFromArtifactPath(metadata.relativePath, siteOrigin)
    if (!pageUrl || !isContentHubPageUrl(pageUrl)) continue
    // Series hubs share the blog card, topic hubs the notes card (MEP-64).
    const section = new URL(pageUrl).pathname.split('/').filter(Boolean)[1]

    for (const [name, values] of [
      ['og:image', metadata.openGraphImages],
      ['twitter:image', metadata.twitterImages],
    ]) {
      if (values.length !== 1 || !isSectionSocialImage(values[0], siteOrigin, section)) {
        failures.push(
          `${metadata.relativePath} content hub must emit exactly one ${name} using the ${section} opengraph-image`,
        )
      }
    }
  }
}

/** `/<locale>/<section>/opengraph-image[-hash].png` on this site, the card a section's pages share. */
function isSectionSocialImage(value, siteOrigin, section) {
  if (!value) return false
  try {
    const url = new URL(value, siteOrigin)
    return (
      url.origin === siteOrigin &&
      new RegExp(`^/[a-z]{2}/${section}/opengraph-image(?:-[a-z0-9]+)?\\.png$`).test(url.pathname)
    )
  } catch {
    return false
  }
}

function verifyContentHubLanguageContracts({
  htmlMetadataByPath,
  sitemapLanguagesByLocation,
  locationSet,
  siteOrigin,
  failures,
}) {
  const metadataByUrl = new Map()
  for (const metadata of htmlMetadataByPath.values()) {
    const pageUrl = pageUrlFromArtifactPath(metadata.relativePath, siteOrigin)
    if (pageUrl) metadataByUrl.set(pageUrl, metadata)
  }

  for (const [pageUrl, metadata] of metadataByUrl) {
    if (!isContentHubPageUrl(pageUrl) || !locationSet.has(pageUrl)) continue
    const htmlLanguages = normalizedLanguageMap(metadata.alternateLanguages)
    const sitemapLanguages = sitemapLanguagesByLocation.get(pageUrl) ?? new Map()
    if (!sameLanguageMap(htmlLanguages, sitemapLanguages)) {
      failures.push(`${metadata.relativePath} content hub HTML and sitemap hreflang clusters do not match`)
    }

    if (isPagedArchiveUrl(pageUrl)) {
      if (htmlLanguages.size > 0) {
        failures.push(`${metadata.relativePath} paged content hub must not emit hreflang alternates`)
      }
      continue
    }
    const xDefault = htmlLanguages.get('x-default')
    if (!xDefault || !locationSet.has(xDefault)) {
      failures.push(`${metadata.relativePath} content hub x-default must point to an exported indexable page`)
    }

    const routeLocale = new URL(pageUrl).pathname.split('/').filter(Boolean)[0]
    for (const [alternateLocale, alternateUrl] of htmlLanguages) {
      if (alternateLocale === 'x-default') continue
      const alternateMetadata = metadataByUrl.get(alternateUrl)
      const reciprocal = alternateMetadata
        ? normalizedLanguageMap(alternateMetadata.alternateLanguages).get(routeLocale)
        : undefined
      if (reciprocal !== pageUrl) {
        failures.push(`${metadata.relativePath} content hub hreflang ${alternateLocale} is not reciprocal`)
      }
    }
  }
}

/** The header language switcher must never send a reader to a page that is not exported. */
export function verifyLocaleSwitchTargets({ htmlMetadataByPath, locales = [], failures }) {
  for (const [relativePath, metadata] of htmlMetadataByPath) {
    const [, source, page] = relativePath.match(/^([^/]+)\/(.+)\.html$/) ?? []
    // Legacy locale stubs meta-refresh away at 0s; the reader never sees their switcher.
    if (!locales.includes(source) || metadata.hasContentLocaleRedirect) continue

    const route = metadata.contentLocaleRoute
    if (route && !route.fallbackPath) {
      failures.push(`${relativePath} lists its content locales without a fallback path`)
      continue
    }
    for (const target of locales) {
      const next = target + localeSwitchPath(`/${page}`, target, route)
      if (!htmlMetadataByPath.has(`${next}.html`)) {
        failures.push(`${relativePath} language switch to /${next} is not exported`)
      }
    }
  }
}

/** verifySitemapPage rejects a noindex page in sitemap.xml, so noindex keeps /admin out of it too. */
export function verifyAdminPage({ htmlMetadataByPath, failures }) {
  const metadata = htmlMetadataByPath.get('admin.html')
  if (!metadata) return
  if (!metadata.noindex || !metadata.nofollow) failures.push('admin.html must be noindex, nofollow')
  if (metadata.openGraphImages.length > 0) failures.push('admin.html must not have a social image')
}

export function verifyStudioHtmlContracts({ htmlMetadataByPath, siteOrigin, failures }) {
  const collectionPageTypes = new Set(['CollectionPage'])

  for (const metadata of htmlMetadataByPath.values()) {
    if (metadata.canonicalUrls.length !== 1) continue

    let canonical
    try {
      canonical = new URL(metadata.canonicalUrls[0], siteOrigin)
    } catch {
      continue
    }
    if (!canonical.pathname.endsWith('/studio')) continue

    if (!metadata.hasStudioStaticOverview) {
      failures.push(`${metadata.relativePath} Studio route must export a no-JavaScript static overview`)
    }
    if (!metadata.openGraphImage || !metadata.twitterImage) {
      failures.push(`${metadata.relativePath} Studio route must export Open Graph and Twitter images`)
    }
    if (metadata.studioHeadingCount !== 1) {
      failures.push(
        `${metadata.relativePath} Studio static overview must contain exactly one H1; found ${metadata.studioHeadingCount}`,
      )
    }

    const moduleLinks = metadata.studioModuleLinks.filter(({ id, href }) => id && href)
    if (moduleLinks.length === 0) {
      failures.push(`${metadata.relativePath} Studio static overview must contain crawlable module links`)
    }
    if (new Set(moduleLinks.map(({ id }) => id)).size !== moduleLinks.length) {
      failures.push(`${metadata.relativePath} Studio static overview contains duplicate module link identifiers`)
    }

    const collectionPages = metadata.jsonLdObjects.filter((value) =>
      schemaHasType(value, collectionPageTypes),
    )
    if (collectionPages.length !== 1) {
      failures.push(
        `${metadata.relativePath} Studio route must emit exactly one CollectionPage object; found ${collectionPages.length}`,
      )
      continue
    }

    const hasPart = Array.isArray(collectionPages[0].hasPart)
      ? collectionPages[0].hasPart
      : collectionPages[0].hasPart
        ? [collectionPages[0].hasPart]
        : []
    const visibleUrls = new Set(
      moduleLinks.map(({ href }) => new URL(href, siteOrigin).toString()),
    )
    const structuredUrls = new Set(
      hasPart
        .map((part) => part?.url)
        .filter((value) => typeof value === 'string')
        .map((value) => new URL(value, siteOrigin).toString()),
    )

    if (
      visibleUrls.size !== structuredUrls.size ||
      [...visibleUrls].some((url) => !structuredUrls.has(url))
    ) {
      failures.push(`${metadata.relativePath} Studio CollectionPage hasPart URLs do not match visible module links`)
    }
  }
}

function verifyArticleHtmlContracts({
  htmlMetadataByPath,
  locationSet,
  sitemapLanguagesByLocation,
  siteOrigin,
  failures,
}) {
  const articleTypes = new Set(['Article', 'BlogPosting', 'NewsArticle'])
  const metadataByUrl = new Map()

  for (const metadata of htmlMetadataByPath.values()) {
    const pageUrl = pageUrlFromArtifactPath(metadata.relativePath, siteOrigin)
    if (pageUrl) metadataByUrl.set(pageUrl, metadata)
  }

  for (const [pageUrl, metadata] of metadataByUrl) {
    if (!isLocalizedArticleUrl(pageUrl)) continue
    if (metadata.canonicalUrls.length !== 1) continue

    let canonical
    try {
      canonical = normalizeUrl(metadata.canonicalUrls[0])
    } catch {
      continue
    }

    const isCanonicalVariant = canonical === pageUrl
    const articleObjects = metadata.jsonLdObjects.filter((value) => schemaHasType(value, articleTypes))
    const htmlLanguages = normalizedLanguageMap(metadata.alternateLanguages)

    if (!isCanonicalVariant) {
      if (!metadata.hasContentLocaleFallback) {
        failures.push(`${metadata.relativePath} is a non-canonical article route without a fallback notice`)
      }
      if (metadata.hasContentLocaleRedirect) {
        if (!metadata.noindex) {
          failures.push(`${metadata.relativePath} legacy locale redirect must be noindex`)
        }
        if (
          metadata.metaRefreshTargets.length !== 1 ||
          normalizeAbsolutePageIdentity(new URL(metadata.metaRefreshTargets[0] ?? '', pageUrl).toString()) !==
            canonical
        ) {
          failures.push(`${metadata.relativePath} legacy locale redirect must meta-refresh to its canonical`)
        }
        const canonicalLocale = new URL(canonical).pathname.split('/').filter(Boolean)[0]
        if (metadata.headingLanguages.length !== 1 || metadata.headingLanguages[0] !== canonicalLocale) {
          failures.push(
            `${metadata.relativePath} legacy locale redirect H1 lang must match canonical locale ${canonicalLocale}`,
          )
        }
      } else if (metadata.noindex) {
        failures.push(`${metadata.relativePath} must use canonical consolidation without noindex`)
      }
      if (locationSet.has(pageUrl)) failures.push(`${metadata.relativePath} fallback URL leaked into sitemap.xml`)
      if (!locationSet.has(canonical)) {
        failures.push(`${metadata.relativePath} fallback canonical is not an indexable sitemap URL: ${canonical}`)
      }
      if (htmlLanguages.size > 0) {
        failures.push(`${metadata.relativePath} fallback URL must not emit hreflang alternates`)
      }
      if (articleObjects.length > 0) {
        failures.push(`${metadata.relativePath} fallback notice must not emit Article structured data`)
      }
      continue
    }

    if (metadata.hasContentLocaleFallback) {
      failures.push(`${metadata.relativePath} self-canonical article rendered a fallback notice`)
    }
    if (metadata.jsonLdErrors.length > 0) {
      failures.push(`${metadata.relativePath} contains invalid JSON-LD`)
    }
    if (articleObjects.length !== 1) {
      failures.push(`${metadata.relativePath} must emit exactly one Article object; found ${articleObjects.length}`)
      continue
    }

    const article = articleObjects[0]
    const routeLocale = new URL(pageUrl).pathname.split('/').filter(Boolean)[0]
    const mainEntity =
      typeof article.mainEntityOfPage === 'string'
        ? article.mainEntityOfPage
        : article.mainEntityOfPage?.['@id']

    if (normalizeUrl(article.url ?? siteOrigin) !== canonical) {
      failures.push(`${metadata.relativePath} Article url does not match its canonical`)
    }
    if (normalizeUrl(mainEntity ?? siteOrigin) !== canonical) {
      failures.push(`${metadata.relativePath} Article mainEntityOfPage does not match its canonical`)
    }
    if (article.inLanguage !== routeLocale) {
      failures.push(`${metadata.relativePath} Article inLanguage must be ${routeLocale}`)
    }
    if (!article.headline || !article.datePublished || !article.image) {
      failures.push(`${metadata.relativePath} Article is missing source-backed headline, datePublished, or image`)
    }
    const schemaHeadline =
      typeof article.headline === 'string' ? article.headline.replace(/\s+/g, ' ').trim() : ''
    if (metadata.headingTexts.length !== 1) {
      failures.push(
        `${metadata.relativePath} canonical Article page must render exactly one visible H1; found ${metadata.headingTexts.length}`,
      )
    } else if (schemaHeadline && schemaHeadline !== metadata.headingTexts[0]) {
      failures.push(`${metadata.relativePath} Article headline must match its visible H1`)
    }
    verifyArticleAuthorContracts({ article, metadata, siteOrigin, failures })

    if (htmlLanguages.get(routeLocale) !== pageUrl) {
      failures.push(`${metadata.relativePath} hreflang cluster must include its own locale and URL`)
    }
    const xDefault = htmlLanguages.get('x-default')
    if (!xDefault || !locationSet.has(xDefault)) {
      failures.push(`${metadata.relativePath} hreflang x-default must point to a canonical article URL`)
    }

    const sitemapLanguages = sitemapLanguagesByLocation.get(pageUrl) ?? new Map()
    if (!sameLanguageMap(htmlLanguages, sitemapLanguages)) {
      failures.push(`${metadata.relativePath} HTML and sitemap hreflang clusters do not match`)
    }

    for (const [alternateLocale, alternateUrl] of htmlLanguages) {
      if (alternateLocale === 'x-default') continue
      const alternateMetadata = metadataByUrl.get(alternateUrl)
      const reciprocal = alternateMetadata
        ? normalizedLanguageMap(alternateMetadata.alternateLanguages).get(routeLocale)
        : undefined
      if (reciprocal !== pageUrl) {
        failures.push(`${metadata.relativePath} hreflang ${alternateLocale} is not reciprocal`)
      }
    }
  }
}

function verifySitemapPage({ loc, outDir, siteOrigin, failures, htmlMetadataByPath }) {
  const htmlPath = htmlPathFromPageUrl(loc, siteOrigin, outDir)
  if (!htmlPath || !existsSync(htmlPath)) {
    failures.push(`Sitemap URL has no exported HTML page: ${loc}`)
    return
  }

  const relativePath = relativeArtifactPath(outDir, htmlPath)
  const metadata = htmlMetadataByPath.get(relativePath)
  if (!metadata) {
    failures.push(`Sitemap HTML metadata was not inspected: ${relativePath}`)
    return
  }
  const { canonicalUrls } = metadata

  if (canonicalUrls.length !== 1) {
    failures.push(`${relativePath} must contain exactly one canonical URL; found ${canonicalUrls.length}`)
  } else {
    let canonical
    try {
      canonical = normalizeUrl(canonicalUrls[0])
    } catch {
      failures.push(`${relativePath} has an invalid canonical URL: ${canonicalUrls[0]}`)
    }
    if (canonical && canonical !== normalizeUrl(loc)) {
      failures.push(`${relativePath} canonical ${canonicalUrls[0]} does not match sitemap URL ${loc}`)
    }
  }

  if (!metadata.hasTitle) {
    failures.push(`${relativePath} is indexable but has no non-empty title`)
  }
  if (!metadata.description) {
    failures.push(`${relativePath} is indexable but has no meta description`)
  }
  if (metadata.noindex) {
    failures.push(`${relativePath} is listed in sitemap.xml but marked noindex`)
  }
  if (!metadata.language) {
    failures.push(`${relativePath} is indexable but has no html lang attribute`)
  }
}

function verifyRequiredLocalizedRoutes({ locationSet, siteOrigin, seoConfig, failures }) {
  const locales = seoConfig?.locales ?? []
  const routes = seoConfig?.requiredLocalizedRoutes ?? []

  for (const route of routes) {
    const policy = seoConfig?.staticPageLocalization?.[route]
    const requiredLocales = Array.isArray(policy?.contentLocales)
      ? policy.contentLocales
      : locales
    for (const locale of requiredLocales) {
      const normalizedRoute = route ? `/${route.replace(/^\/+|\/+$/g, '')}` : ''
      const requiredUrl = normalizeUrl(`${siteOrigin}/${locale}${normalizedRoute}`)
      if (!locationSet.has(requiredUrl)) {
        failures.push(`sitemap.xml is missing required localized route: ${requiredUrl}`)
      }
    }
  }
}

function verifyCanonicalHtmlParity({ htmlMetadataByPath, locationSet, outDir, siteOrigin, failures }) {
  let canonicalHtmlCount = 0

  for (const metadata of htmlMetadataByPath.values()) {
    // Ownership proof files such as google*.html are served with an HTML
    // extension but are plain verification tokens, not indexable documents.
    if (!metadata.isDocument || metadata.noindex) continue

    if (metadata.canonicalUrls.length !== 1) {
      failures.push(
        `${metadata.relativePath} is indexable but must contain exactly one canonical URL; found ${metadata.canonicalUrls.length}`,
      )
      continue
    }

    let canonical
    try {
      canonical = normalizeUrl(metadata.canonicalUrls[0])
    } catch {
      failures.push(
        `${metadata.relativePath} is indexable but has an invalid canonical URL: ${metadata.canonicalUrls[0]}`,
      )
      continue
    }
    if (new URL(canonical).origin !== siteOrigin) continue

    const canonicalPath = htmlPathFromPageUrl(canonical, siteOrigin, outDir)
    if (!canonicalPath || path.resolve(canonicalPath) !== path.resolve(metadata.absolutePath)) continue

    canonicalHtmlCount += 1
    if (!locationSet.has(canonical)) {
      failures.push(
        `${metadata.relativePath} is self-canonical and indexable but missing from sitemap.xml: ${canonical}`,
      )
    }
  }

  return canonicalHtmlCount
}

export function verifySitemap({ outDir, siteOrigin, seoConfig, failures, htmlMetadataByPath }) {
  const sitemapPath = path.join(outDir, 'sitemap.xml')
  if (!existsSync(sitemapPath)) {
    failures.push('Missing sitemap.xml')
    return { urlCount: 0 }
  }

  const sitemap = readFileSync(sitemapPath, 'utf8')
  const blocks = [...sitemap.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)].map((match) => match[1])
  const locations = []
  const alternates = []
  const sitemapLanguageEntries = []

  for (const block of blocks) {
    const locMatch = block.match(/<loc>([\s\S]*?)<\/loc>/i)
    if (!locMatch) {
      failures.push('sitemap.xml contains a URL entry without <loc>')
      continue
    }
    const loc = decodeXml(locMatch[1].trim())
    locations.push(loc)

    const alternateTags = block.match(/<xhtml:link\b[^>]*>/gi) ?? []
    const alternateAttributes = alternateTags.map(attributesFromTag)
    // Paged archives (page >= 2) are not translations of each other, so they carry no hreflang (MEP-65).
    if (isPagedArchiveUrl(loc)) {
      if (alternateAttributes.length > 0) {
        failures.push(`Sitemap paged archive URL must not carry hreflang alternates: ${loc}`)
      }
    } else if (!alternateAttributes.some((attributes) => attributes.get('hreflang') === 'x-default')) {
      failures.push(`Sitemap URL is missing an x-default alternate: ${loc}`)
    }
    for (const attributes of alternateAttributes) {
      const href = attributes.get('href')
      const language = attributes.get('hreflang')
      if (attributes.get('rel') === 'alternate' && href) {
        alternates.push({ loc, href })
        if (language) sitemapLanguageEntries.push({ loc, language, href })
      }
    }
  }

  const normalizedLocations = []

  for (const loc of locations) {
    let parsed
    try {
      parsed = new URL(loc)
    } catch {
      failures.push(`sitemap.xml contains an invalid URL: ${loc}`)
      continue
    }
    if (parsed.origin !== siteOrigin) failures.push(`Sitemap URL uses an unexpected origin: ${loc}`)
    if (parsed.protocol !== 'https:') failures.push(`Sitemap URL must use HTTPS: ${loc}`)
    if (parsed.search || parsed.hash) failures.push(`Sitemap URL must not contain query or fragment: ${loc}`)
    normalizedLocations.push(normalizeUrl(loc))
  }

  const locationSet = new Set(normalizedLocations)
  if (locationSet.size !== normalizedLocations.length) failures.push('sitemap.xml contains duplicate <loc> URLs')
  const sitemapLanguagesByLocation = new Map()

  for (const { loc, language, href } of sitemapLanguageEntries) {
    let normalizedLocation
    let normalizedHref
    try {
      normalizedLocation = normalizeUrl(loc)
      normalizedHref = normalizeUrl(href)
    } catch {
      continue
    }
    const languageMap = sitemapLanguagesByLocation.get(normalizedLocation) ?? new Map()
    languageMap.set(language, normalizedHref)
    sitemapLanguagesByLocation.set(normalizedLocation, languageMap)
  }

  for (const { loc, href } of alternates) {
    let normalizedHref
    try {
      normalizedHref = normalizeUrl(href)
    } catch {
      failures.push(`Sitemap alternate from ${loc} is invalid: ${href}`)
      continue
    }
    if (!locationSet.has(normalizedHref)) {
      failures.push(`Sitemap alternate from ${loc} is not indexable: ${href}`)
    }
  }

  for (const loc of locationSet) {
    verifySitemapPage({ loc, outDir, siteOrigin, failures, htmlMetadataByPath })
  }
  verifyRequiredLocalizedRoutes({ locationSet, siteOrigin, seoConfig, failures })
  const focusedStaticPageCount = verifyLocalizedPageIdentityContracts({
    htmlMetadataByPath,
    siteOrigin,
    seoConfig,
    failures,
    locationSet,
    sitemapLanguagesByLocation,
  })
  const canonicalHtmlCount = verifyCanonicalHtmlParity({
    htmlMetadataByPath,
    locationSet,
    outDir,
    siteOrigin,
    failures,
  })
  if (locationSet.size !== canonicalHtmlCount) {
    failures.push(
      `sitemap.xml contains ${locationSet.size.toLocaleString('en-US')} unique URLs but the export contains ${canonicalHtmlCount.toLocaleString('en-US')} indexable self-canonical pages`,
    )
  }
  verifyArticleHtmlContracts({
    htmlMetadataByPath,
    locationSet,
    sitemapLanguagesByLocation,
    siteOrigin,
    failures,
  })
  verifyContentHubLanguageContracts({
    htmlMetadataByPath,
    sitemapLanguagesByLocation,
    locationSet,
    siteOrigin,
    failures,
  })
  return { urlCount: locationSet.size, canonicalHtmlCount, focusedStaticPageCount }
}
