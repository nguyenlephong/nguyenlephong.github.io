// Static artifact gate: nothing secret, private or unpublished may ship.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import {
  isContentPublishedAtBuildDate,
  resolveContentBuildDate,
} from '../../src/lib/content/publication-contract.mjs'
import { decodeHtmlCodePoint } from './artifact-html.mjs'

const FORBIDDEN_PUBLIC_ROUTE_SEGMENTS = new Set([
  'heartbeats',
  'blog-data',
  'notes-data',
  'thoughts-data',
])

export const PUBLIC_TEXT_EXTENSIONS = new Set([
  '.atom',
  '.cjs',
  '.css',
  '.csv',
  '.env',
  '.htm',
  '.html',
  '.js',
  '.json',
  '.key',
  '.map',
  '.md',
  '.mjs',
  '.pem',
  '.rss',
  '.rsc',
  '.srt',
  '.svg',
  '.tsv',
  '.txt',
  '.vtt',
  '.webmanifest',
  '.xml',
  '.yaml',
  '.yml',
])

const STATIC_ROUTE_EXTENSION_PATTERN = [...PUBLIC_TEXT_EXTENSIONS]
  .sort((left, right) => right.length - left.length)
  .map((extension) => escapeRegExp(extension))
  .join('|')

const CONTENT_REFERENCE_TOKEN_PATTERN = new RegExp(
  `["']slug["']\\s*:\\s*["'](?<rawSlug>[^"']+)["']` +
    `|/(?:[a-z]{2}/)?blog/(?!series(?:/|$)|page(?:/|$))[^/\\s"'<>?#]+/(?<blogSlug>[a-z0-9]+(?:-[a-z0-9]+)*)(?:${STATIC_ROUTE_EXTENSION_PATTERN})?(?=$|[/?#"'<>\\s])` +
    `|/(?:[a-z]{2}/)?notes/(?!topics(?:/|$)|page(?:/|$))(?<notesSlug>[a-z0-9]+(?:-[a-z0-9]+)*)(?:${STATIC_ROUTE_EXTENSION_PATTERN})?(?=$|[/?#"'<>\\s])`,
  'gi',
)

export const PRIVATE_QUERY_URL_SCAN_EXTENSIONS = new Set([
  '.htm',
  '.html',
  '.json',
  '.rsc',
  '.txt',
])

const ABSOLUTE_HTTP_URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi

function containsCrediblePrivateKeyBlock(content) {
  // Firebase service-account JSON and generated JavaScript commonly retain
  // PEM line breaks as literal `\n` sequences. Inspect both representations so
  // an exported credential cannot evade the public-artifact gate by encoding
  // its newlines.
  const representations = [content, content.replace(/\\r\\n|\\n|\\r/g, '\n')]

  for (const representation of representations) {
    const blockPattern =
      /-----BEGIN ((?:(?:RSA|DSA|EC|OPENSSH|ENCRYPTED) )?PRIVATE KEY)-----([\s\S]*?)-----END \1-----/g

    for (const match of representation.matchAll(blockPattern)) {
      const payload = match[2]
        .split(/\r?\n/)
        .filter((line) => !/^(?:Proc-Type|DEK-Info):/.test(line.trim()))
        .join('')
        .replaceAll(/\s/g, '')

      if (payload.length >= 64 && /^[A-Za-z0-9+/]+={0,2}$/.test(payload)) return true
    }
  }
  return false
}

const SECRET_PATTERNS = [
  {
    name: 'private key',
    prefixes: ['-----BEGIN'],
    detect: containsCrediblePrivateKeyBlock,
  },
  {
    name: 'AWS access key',
    prefixes: ['AKIA', 'ASIA'],
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  },
  {
    name: 'GitHub token',
    prefixes: ['ghp_', 'gho_', 'ghu_', 'ghs_', 'ghr_', 'github_pat_'],
    pattern: /\b(?:gh[opusr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/,
  },
  {
    name: 'Slack token',
    prefixes: ['xoxb-', 'xoxa-', 'xoxp-', 'xoxr-', 'xoxs-'],
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/,
  },
  {
    name: 'Stripe live secret',
    prefixes: ['sk_live_'],
    pattern: /\bsk_live_[A-Za-z0-9]{16,}\b/,
  },
  {
    name: 'OpenAI secret',
    prefixes: ['sk-proj-', 'sk-svcacct-'],
    pattern: /\bsk-(?:proj-|svcacct-)[A-Za-z0-9_-]{20,}\b/,
  },
  {
    name: 'hard-coded infrastructure secret',
    prefixes: [
      'AWS_SECRET_ACCESS_KEY',
      'R2_SECRET_ACCESS_KEY',
      'CLOUDFLARE_R2_SECRET_ACCESS_KEY',
      'CLOUDFLARE_API_TOKEN',
      'FIREBASE_PRIVATE_KEY',
      'FIREBASE_ADMIN_PRIVATE_KEY',
      'private_key',
    ],
    pattern:
      /["']?(?:AWS_SECRET_ACCESS_KEY|R2_SECRET_ACCESS_KEY|CLOUDFLARE_R2_SECRET_ACCESS_KEY|CLOUDFLARE_API_TOKEN|FIREBASE_PRIVATE_KEY|FIREBASE_ADMIN_PRIVATE_KEY|private_key)["']?\s*[=:]\s*["']?(?!example\b|placeholder\b|replace[-_ ]?me\b)([A-Za-z0-9_+/=-]{20,})["']?/i,
  },
]

function normalizeArtifactPathSegment(value) {
  let normalized = value
  for (let index = 0; index < 3; index += 1) {
    try {
      const decoded = decodeURIComponent(normalized)
      if (decoded === normalized) break
      normalized = decoded
    } catch {
      break
    }
  }
  return normalized.toLowerCase()
}

export function forbiddenPublicRouteSegment(relativePath) {
  for (const rawSegment of relativePath.split('/')) {
    const segment = normalizeArtifactPathSegment(rawSegment)
    for (const forbidden of FORBIDDEN_PUBLIC_ROUTE_SEGMENTS) {
      if (segment === forbidden || segment.startsWith(forbidden + '.')) return forbidden
    }
  }
  return null
}

function normalizePublicRouteReferenceContent(content) {
  let normalized = content.replaceAll('\\/', '/')

  for (let index = 0; index < 3; index += 1) {
    const decoded = normalized
      .replace(/\\u00([0-9a-f]{2})/gi, (_, hex) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      )
      .replace(/\\x([0-9a-f]{2})/gi, (_, hex) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      )
      .replace(/&#x([0-9a-f]{1,6});/gi, (match, hex) =>
        decodeHtmlCodePoint(match, hex, 16),
      )
      .replace(/&#([0-9]{1,7});/g, (match, decimal) =>
        decodeHtmlCodePoint(match, decimal, 10),
      )
      .replace(/&sol;/gi, '/')
      .replace(/%([0-9a-f]{2})/gi, (_, hex) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      )

    if (decoded === normalized) break
    normalized = decoded
  }

  return normalized
}

export function inspectForbiddenPublicRouteReferences(
  content,
  relativePath,
  failures,
  referenceMatches,
) {
  const normalized = normalizePublicRouteReferenceContent(content)

  for (const forbidden of FORBIDDEN_PUBLIC_ROUTE_SEGMENTS) {
    const pathReference = new RegExp(
      `/${forbidden}(?=$|[/?#.\\s"'\\x60,;:)}\\]])`,
      'i',
    )
    const segmentLiteral = new RegExp(`["'\\x60]${forbidden}["'\\x60]`, 'i')
    const routeFile = new RegExp(
      `(?:^|["'\\x60\\s:=,(\\[])${forbidden}\\.(?:html?|txt|rsc)(?=$|[?#"'\\x60\\s,;:)}\\]])`,
      'i',
    )

    if (
      !pathReference.test(normalized) &&
      !segmentLiteral.test(normalized) &&
      !routeFile.test(normalized)
    ) {
      continue
    }

    referenceMatches.push({ path: relativePath, segment: forbidden })
    // Report only the artifact path. Echoing content could repeat private data
    // from a generated page, route manifest, or service-worker cache list.
    failures.push(
      'Forbidden private route reference "' +
        forbidden +
        '" is present in public artifact content: ' +
        relativePath,
    )
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Drafts and scheduled articles, which must not leak into the public artifact. */
export function loadUnpublishedContent(rootDir) {
  const buildDate = resolveContentBuildDate(process.env.CONTENT_BUILD_DATE)
  return ['blog', 'notes'].flatMap((surface) => {
    const indexPath = path.join(rootDir, 'content', `${surface}-data`, '_index.json')
    if (!existsSync(indexPath)) return []
    return JSON.parse(readFileSync(indexPath, 'utf8'))
      .posts.filter((post) => !isContentPublishedAtBuildDate(post, buildDate))
      .map(({ slug }) => ({ slug, surface }))
  })
}

export function buildUnpublishedContentLookup(unpublishedContent) {
  const bySlug = new Map()
  const bySurface = new Map([
    ['blog', new Map()],
    ['notes', new Map()],
  ])

  for (const entry of unpublishedContent) {
    if (bySlug.has(entry.slug)) {
      throw new Error(`Unpublished content contains a globally duplicate slug: ${entry.slug}`)
    }
    bySlug.set(entry.slug, entry)
    bySurface.get(entry.surface)?.set(entry.slug, entry)
  }
  return { bySlug, bySurface }
}

function extractPublicContentReferenceTokens(content) {
  const normalized = normalizePublicRouteReferenceContent(content).replaceAll('\\"', '"')
  const rawSlugs = new Set()
  const routeSlugs = new Map([
    ['blog', new Set()],
    ['notes', new Set()],
  ])

  for (const match of normalized.matchAll(CONTENT_REFERENCE_TOKEN_PATTERN)) {
    if (match.groups.rawSlug) rawSlugs.add(match.groups.rawSlug)
    else if (match.groups.blogSlug) routeSlugs.get('blog').add(match.groups.blogSlug)
    else if (match.groups.notesSlug) routeSlugs.get('notes').add(match.groups.notesSlug)
  }
  return { rawSlugs, routeSlugs }
}

export function inspectUnpublishedContentReferences(
  content,
  relativePath,
  unpublishedContentLookup,
  failures,
  referenceMatches,
) {
  const tokens = extractPublicContentReferenceTokens(content)
  const matched = new Map()
  for (const slug of tokens.rawSlugs) {
    const entry = unpublishedContentLookup.bySlug.get(slug)
    if (entry) matched.set(`${entry.surface}:${entry.slug}`, entry)
  }
  for (const [surface, slugs] of tokens.routeSlugs) {
    const surfaceLookup = unpublishedContentLookup.bySurface.get(surface)
    for (const slug of slugs) {
      const entry = surfaceLookup?.get(slug)
      if (entry) matched.set(`${entry.surface}:${entry.slug}`, entry)
    }
  }

  for (const entry of matched.values()) {
    referenceMatches.push({ path: relativePath, slug: entry.slug, surface: entry.surface })
    failures.push(
      `Unpublished ${entry.surface} content is present in the public artifact: ${relativePath} (${entry.slug})`,
    )
  }
}

export function inspectSecrets(content, relativePath, failures, secretMatches) {
  for (const { name, prefixes, pattern, detect } of SECRET_PATTERNS) {
    if (!prefixes.some((prefix) => content.includes(prefix))) continue
    if (!(detect ? detect(content) : pattern.test(content))) continue
    secretMatches.push({ path: relativePath, pattern: name })
    failures.push(`Potential ${name} is present in public artifact: ${relativePath}`)
  }
}

function normalizeSensitiveQueryName(value) {
  let normalized = value
  for (let index = 0; index < 3; index += 1) {
    try {
      const decoded = decodeURIComponent(normalized)
      if (decoded === normalized) break
      normalized = decoded
    } catch {
      break
    }
  }

  return normalized.trim().toLowerCase().replace(/^(?:amp;)+/, '')
}

export function hasPrivateOrSignedQuery(url) {
  for (const rawName of url.searchParams.keys()) {
    const name = normalizeSensitiveQueryName(rawName)
    if (
      name === 'googleaccessid' ||
      /^(?:x-amz|x-goog|goog)-/.test(name) ||
      /(?:^|[-_.])(signature|token|expires|credential)(?:$|[-_.])/.test(name)
    ) {
      return true
    }
  }
  return false
}

function normalizePublicArtifactUrlEncoding(content) {
  return content
    .replaceAll('\\/', '/')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003f/gi, '?')
    .replace(/\\u003d/gi, '=')
    .replace(/&#(?:0*38|x0*26);/gi, '&')
}

export function inspectPrivateQueryUrls(content, relativePath, failures, matches) {
  const normalizedContent = normalizePublicArtifactUrlEncoding(content)
  const seen = new Set()

  for (const candidate of normalizedContent.match(ABSOLUTE_HTTP_URL_PATTERN) ?? []) {
    let url
    try {
      url = new URL(candidate)
    } catch {
      continue
    }
    if (!hasPrivateOrSignedQuery(url)) continue

    // Report path only. Echoing the URL could expose the credential value that
    // this artifact gate is intended to keep out of a public deployment log.
    const key = `${url.origin}${url.pathname}`
    if (seen.has(key)) continue
    seen.add(key)
    matches.push({ path: relativePath })
    failures.push(`Signed or private query URL is present in public artifact: ${relativePath}`)
  }
}

export function shouldScanSecrets(relativePath, extension, configuredExtensions) {
  const basename = path.posix.basename(relativePath).toLowerCase()
  return (
    configuredExtensions.has(extension) ||
    extension === '' ||
    basename === '.env' ||
    basename.startsWith('.env.')
  )
}
