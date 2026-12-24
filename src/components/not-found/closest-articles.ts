// Which articles a broken address most likely meant. Compares slugs by the three-letter pieces they share,
// so a typo, a cut-off link or an article that moved to another category still finds its way.

const MIN_LIKENESS = 0.45
const LIMIT = 3

function pieces(slug: string): Set<string> {
  const padded = `-${slug}-`
  return new Set(Array.from({ length: padded.length - 2 }, (_, i) => padded.slice(i, i + 3)))
}

/** The part of the address that names an article, or null when nothing in it could. */
export function requestedSlug(pathname: string): string | null {
  const last = pathname.split('/').filter(Boolean).at(-1) ?? ''
  const slug = last.toLowerCase().replace(/\.html?$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return slug.includes('-') ? slug : null
}

/** Best match first. */
export function closestArticles<T extends { slug: string }>(slug: string, articles: readonly T[]): T[] {
  const wanted = pieces(slug)
  return articles
    .map((article) => {
      const has = pieces(article.slug)
      const shared = [...wanted].filter((piece) => has.has(piece)).length
      return { article, likeness: (2 * shared) / (wanted.size + has.size) }
    })
    .filter(({ likeness }) => likeness >= MIN_LIKENESS)
    .sort((a, b) => b.likeness - a.likeness)
    .slice(0, LIMIT)
    .map(({ article }) => article)
}
