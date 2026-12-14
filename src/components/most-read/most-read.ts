// Pure part of the "Most read" list on /blog and /notes: joins the site's top view counters with the
// locale's search index, so titles are in the reader's language and unpublished items drop out.

export interface IndexedItem {
  slug: string
  title: string
  readingMinutes: number
  /** Blog items carry their category; notes live under "notes". */
  category?: string
}

export interface MostReadItem {
  href: string
  title: string
  minutes: number
  views: number
}

/** Fewer than this and the list reads as noise, so it is not shown. */
export const MIN_ITEMS = 3

export function pickMostRead(
  top: ReadonlyArray<{ id: string; views: number }>,
  items: readonly IndexedItem[],
  kind: 'blog' | 'notes',
  locale: string,
  count = 5,
): MostReadItem[] {
  const idOf = (item: IndexedItem) => (kind === 'notes' ? `notes__${item.slug}` : `${item.category}__${item.slug}`)
  const byId = new Map(items.map((item) => [idOf(item), item]))
  const picked = top.flatMap(({ id, views }) => {
    const item = byId.get(id)
    if (!item) return []
    const href = kind === 'notes' ? `/${locale}/notes/${item.slug}` : `/${locale}/blog/${item.category}/${item.slug}`
    return [{ href, title: item.title, minutes: item.readingMinutes, views }]
  })
  return picked.length >= MIN_ITEMS ? picked.slice(0, count) : []
}
