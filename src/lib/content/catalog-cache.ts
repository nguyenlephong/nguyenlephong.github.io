import { getContentVersionTracker } from './freshness'

const MAX_ATTEMPTS = 3

interface CatalogCacheOptions<Index, Catalog extends { index: Index }> {
  /** Names the content in error messages, e.g. "Blog". */
  label: string
  dir: string
  build: () => Catalog
  /** Overlays one locale on the canonical catalog; returns the canonical index when it has no override. */
  localize: (catalog: Catalog, locale: string) => Index
}

interface CatalogCache<Index, Catalog> {
  catalog: () => Catalog
  localizedIndex: (locale: string) => Index
  invalidate: () => void
}

/**
 * Catalog validation scans every authored body, so each catalog is built once
 * per content version. In development an edit made during a build discards that
 * attempt, so an old catalog is never filed under a newer version.
 */
export function createCatalogCache<Index, Catalog extends { index: Index }>({
  label,
  dir,
  build,
  localize,
}: CatalogCacheOptions<Index, Catalog>): CatalogCache<Index, Catalog> {
  const tracker = process.env.NODE_ENV === 'production' ? null : getContentVersionTracker(dir)
  const currentVersion = (): number => tracker?.currentVersion() ?? 0
  let base: { version: number; catalog: Catalog } | null = null
  const localized = new Map<string, Index>()

  function snapshot(): { version: number; catalog: Catalog } {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const version = currentVersion()
      if (base?.version === version) return base

      const catalog = build()
      if (currentVersion() !== version) continue

      base = { version, catalog }
      localized.clear()
      return base
    }
    throw new Error(`${label} content changed repeatedly while building a stable catalog snapshot`)
  }

  function localizedIndex(locale: string): Index {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const { version, catalog } = snapshot()
      const cached = localized.get(locale)
      if (cached) return cached

      const index = localize(catalog, locale)
      if (currentVersion() !== version) continue

      localized.set(locale, index)
      return index
    }
    throw new Error(`${label} content (${locale}) changed repeatedly while building a stable localized catalog`)
  }

  return {
    catalog: () => snapshot().catalog,
    localizedIndex,
    invalidate: () => {
      base = null
      localized.clear()
    },
  }
}
