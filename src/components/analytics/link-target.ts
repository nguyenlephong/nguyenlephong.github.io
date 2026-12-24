/** Which article a link leads to, read off its address: `/vi/blog/<category>/<slug>`, `/vi/notes/<slug>`, `/vi/paths#<id>`. */
export function linkTarget({ pathname, hash }: Pick<URL, 'pathname' | 'hash'>): { category: string | null; slug: string | null } {
  const [, ...parts] = pathname.split('/').filter(Boolean)
  return { category: parts.at(-2) ?? null, slug: hash.slice(1) || (parts.at(-1) ?? null) }
}
