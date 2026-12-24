/** Address of a search or filter view. Campaign tags and the #anchor of the current address stay. */
export function explorerUrl(
  { pathname, search, hash }: Pick<Location, 'pathname' | 'search' | 'hash'>,
  view: Record<string, string | null>,
): string {
  const params = new URLSearchParams(search)
  for (const [name, value] of Object.entries(view)) {
    if (value) params.set(name, value)
    else params.delete(name)
  }
  const query = params.toString()
  return `${pathname}${query && `?${query}`}${hash}`
}
