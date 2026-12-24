export function uniqueSorted(values) {
  return [...new Set(values)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

export function extractDocumentAssetReferences(html) {
  const references = []
  const attributePattern = /<([a-z][\w-]*)\b[^>]*?\s(?:src|href)=["']([^"'<>]+)["']/gi

  for (const match of html.matchAll(attributePattern)) {
    // <a href> is a link the reader may never follow (the resume PDF), not a subresource.
    if (match[1].toLowerCase() === 'a') continue
    const raw = match[2].replaceAll('&amp;', '&')
    if (!raw.startsWith('/')) continue
    try {
      const url = new URL(raw, 'https://artifact.invalid')
      if (url.origin !== 'https://artifact.invalid') continue
      const relativePath = decodeURIComponent(url.pathname).replace(/^\/+/, '')
      if (relativePath) references.push(relativePath)
    } catch {
      // Final artifact verification remains independent and owns malformed URLs.
    }
  }

  return uniqueSorted(references)
}
