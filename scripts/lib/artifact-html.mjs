// Tag parsing and URL-to-file mapping shared by the static artifact gate.
import path from 'node:path'

export function decodeXml(value) {
  // "&amp;" last so "&amp;#39;" stays a literal "&#39;"; React escapes ' as &#x27;.
  return value
    .replace(/&#x([0-9a-f]{1,6});/gi, (entity, hex) => decodeHtmlCodePoint(entity, hex, 16))
    .replace(/&#([0-9]{1,7});/g, (entity, decimal) => decodeHtmlCodePoint(entity, decimal, 10))
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
}

export function attributesFromTag(tag) {
  const attributes = new Map()
  const pattern = /([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

  for (const match of tag.matchAll(pattern)) {
    attributes.set(match[1].toLowerCase(), decodeXml(match[2] ?? match[3] ?? ''))
  }

  return attributes
}

export function collectTags(html, tagName) {
  return html.match(new RegExp(`<${tagName}\\b[^>]*>`, 'gi')) ?? []
}

export function collectElementTexts(html, tagName) {
  const pattern = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}\\s*>`, 'gi')

  return [...html.matchAll(pattern)].map((match) =>
    decodeXml(match[1].replace(/<[^>]*>/g, ' '))
      .replace(/&#x([0-9a-f]{1,6});/gi, (entity, hex) => decodeHtmlCodePoint(entity, hex, 16))
      .replace(/&#([0-9]{1,7});/g, (entity, decimal) => decodeHtmlCodePoint(entity, decimal, 10))
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  )
}

export function normalizeUrl(value) {
  const url = new URL(value)
  url.hash = ''
  const normalized = url.toString()
  return url.pathname === '/' ? normalized : normalized.replace(/\/$/, '')
}

export function relativeArtifactPath(outDir, absolutePath) {
  return path.relative(outDir, absolutePath).split(path.sep).join('/')
}

export function decodeHtmlCodePoint(match, value, radix) {
  const codePoint = Number.parseInt(value, radix)
  return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : match
}

export function artifactPathFromUrl(value, siteOrigin, outDir) {
  let url
  try {
    url = new URL(value, siteOrigin)
  } catch {
    return null
  }

  if (url.origin !== siteOrigin) return null

  let pathname
  try {
    pathname = decodeURIComponent(url.pathname)
  } catch {
    return null
  }

  const relative = pathname.replace(/^\/+/, '')
  const resolved = path.resolve(outDir, relative)
  const withinArtifact = path.relative(outDir, resolved)
  if (withinArtifact.startsWith('..') || path.isAbsolute(withinArtifact)) return null
  return resolved
}
