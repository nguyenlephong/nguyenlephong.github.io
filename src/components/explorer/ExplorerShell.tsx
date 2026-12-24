'use client'

import { Suspense, useEffect, type CSSProperties, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import { LuListFilter, LuSearch, LuX } from 'react-icons/lu'
import BlogPagination from '@/components/explorer/BlogPagination'
import { track, type AnalyticsEvent } from '@/lib/analytics'
import SettledStatus from './SettledStatus'
import { READING_TIMES, type ReadingTime } from './reading-time'
import type { ExplorerApi, ExplorerFilterOption } from './useExplorer'

/** Pre-resolved control strings (shared keys, per-surface namespace). */
export interface ExplorerLabels {
  searchPlaceholder: string
  searchLabel: string
  clearSearch: string
  filtersLabel: string
  clear: string
  /** "All categories" / "All topics". */
  allFilters: string
  popularTags: string
  timeLabel: string
  times: Record<ReadingTime, string>
  noResults: string
  results: (count: number) => string
  /** Shown instead of the static total while the search index loads. */
  searching: string
  pagination: { label: string; prev: string; next: string; goToPage: string; page: string }
}

interface ExplorerShellProps<T> {
  explorer: ExplorerApi<T>
  filters: ExplorerFilterOption[]
  popularTags: string[]
  labels: ExplorerLabels
  paletteId: string
  /** Extra wrapper class, e.g. `notes-explorer`. */
  className?: string
  trackingSurface?: 'blog' | 'notes'
  searchStatus?: 'idle' | 'loading' | 'ready' | 'error'
  postStatsStatus?: 'waiting' | 'loading' | 'ready' | 'skipped'
  searchUnavailableLabel: string
  onSearchIntent: () => void
  renderItem: (item: T) => ReactNode
  /** Shown between the controls and the list only while no search or filter is active. */
  lead?: ReactNode
  /** Between the lead and the list; a search moves it below the results (blog.css). */
  map?: ReactNode
  /** Names the unfiltered list. */
  listHeading?: ReactNode
}

/** Renders nothing. On its own so that only this part, not the article list, waits for the browser's address. */
function AddressFollower({ onChange }: { onChange: () => void }) {
  const search = useSearchParams().toString()
  useEffect(() => {
    onChange()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])
  return null
}

function accentStyle(color?: string): CSSProperties | undefined {
  return color ? ({ '--blog-accent': color } as CSSProperties) : undefined
}

/**
 * Presentational shell for the blog/notes index: command bar, filter palette,
 * no-JS fallback, post list, pagination, and empty state. State lives in
 * {@link useExplorer}; per-option `color` drives `--blog-accent`.
 */
export function ExplorerShell<T>({
  explorer,
  filters,
  popularTags,
  labels,
  paletteId,
  className,
  trackingSurface,
  searchStatus = 'idle',
  postStatsStatus = 'waiting',
  searchUnavailableLabel,
  onSearchIntent,
  renderItem,
  lead,
  map,
  listHeading,
}: ExplorerShellProps<T>) {
  const {
    view,
    pageItems,
    totalPages,
    safePage,
    count,
    paletteOpen,
    palettePlacement,
    commandRef,
    toggleRef,
    listTopRef,
    hasFilters,
    activeFilter,
    activeColor,
    isStaticBrowsing,
    staticPagination,
    followUrl,
    onSearch,
    closePalette,
    togglePaletteVisibility,
    clearAll,
    clearTag,
    changePage,
    chooseAllFilters,
    chooseFilter,
    chooseTag,
    chooseTime,
  } = explorer

  const trackExplorer = (event: AnalyticsEvent, props?: Record<string, unknown>) => {
    if (!trackingSurface) return
    track(event, {
      surface: trackingSurface,
      result_count: count,
      active_filter: view.filter || null,
      active_tag: view.tag || null,
      active_time: view.time,
      page: safePage,
      ...props,
    })
  }

  // The static total is not an answer to a query; never show it as one.
  const countText =
    hasFilters && isStaticBrowsing && searchStatus !== 'error' ? labels.searching : labels.results(count)

  return (
    <div
      className={['blog-explorer', className].filter(Boolean).join(' ')}
      style={accentStyle(activeColor)}
      aria-busy={searchStatus === 'loading'}
      data-deferred-post-stats={postStatsStatus}
      data-explorer-result-count={count}
      data-search-status={searchStatus}
      data-filtered={hasFilters || undefined}
    >
      <Suspense fallback={null}>
        <AddressFollower onChange={followUrl} />
      </Suspense>
      <div className="blog-explorer__controls">
        <div
          className={`blog-command is-${palettePlacement}${paletteOpen ? ' is-open' : ''}`}
          ref={commandRef}
        >
          <div className="blog-command__bar">
            <LuSearch className="blog-search__icon" aria-hidden="true" />
            <input
              type="search"
              className="blog-search__input"
              value={view.query}
              onChange={(e) => {
                onSearchIntent()
                // Search and filter are separate intents; typing must never sit under the palette.
                closePalette()
                onSearch(e.target.value)
              }}
              onFocus={() => {
                onSearchIntent()
              }}
              onBlur={() => {
                const query = view.query.trim()
                if (!query) return
                trackExplorer('explorer_search', { query_length: query.length })
              }}
              placeholder={labels.searchPlaceholder}
              aria-label={labels.searchLabel}
              autoComplete="off"
            />
            <p className="blog-command__count" aria-hidden="true">
              {countText}
            </p>
            <SettledStatus text={countText} />
            {view.query && (
              <button
                type="button"
                className="blog-search__clear"
                onClick={(event) => {
                  trackExplorer('explorer_clear', { clear_kind: 'search' })
                  onSearch('')
                  event.currentTarget.parentElement?.querySelector('input')?.focus()
                }}
                aria-label={labels.clearSearch}
              >
                <LuX aria-hidden="true" />
              </button>
            )}
            <button
              ref={toggleRef}
              type="button"
              className="blog-command__toggle"
              onClick={() => {
                onSearchIntent()
                trackExplorer('explorer_palette_toggle', { open_next: !paletteOpen })
                togglePaletteVisibility()
              }}
              aria-label={labels.filtersLabel}
              aria-controls={paletteId}
              aria-expanded={paletteOpen}
            >
              <LuListFilter aria-hidden="true" />
            </button>
          </div>

          {/* A chosen time clears with a second press; a new row here would push it away from the finger. */}
          {(view.query || view.filter || view.tag) && (
            <div className="blog-command__tokens">
              {activeFilter && (
                <button
                  type="button"
                  className="blog-command__token"
                  onClick={() => {
                    trackExplorer('explorer_filter_select', {
                      filter_id: 'all',
                      previous_filter: activeFilter.id,
                    })
                    chooseAllFilters()
                  }}
                  aria-label={`${labels.clear} ${activeFilter.label}`}
                >
                  <span>{activeFilter.label}</span>
                  <LuX aria-hidden="true" />
                </button>
              )}
              {view.tag && (
                <button
                  type="button"
                  className="blog-command__token"
                  onClick={() => {
                    trackExplorer('explorer_clear', { clear_kind: 'tag' })
                    clearTag()
                  }}
                  aria-label={`${labels.clear} ${view.tag}`}
                >
                  <span>{view.tag}</span>
                  <LuX aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="blog-command__reset"
                onClick={() => {
                  trackExplorer('explorer_clear', { clear_kind: 'all' })
                  clearAll()
                }}
              >
                {labels.clear}
              </button>
            </div>
          )}

          {/* Always mounted (even closed) so the triggers' aria-controls
              keeps pointing at a real element instead of a missing id. */}
          <div
            id={paletteId}
            className="blog-command__palette"
            role="region"
            aria-label={labels.filtersLabel}
            hidden={!paletteOpen}
          >
            {paletteOpen && (
              <>
                <section className="blog-command__section">
                  <p className="blog-command__label">{labels.filtersLabel}</p>
                  <div
                    className="blog-command__options"
                    role="group"
                    aria-label={labels.filtersLabel}
                  >
                    <button
                      type="button"
                      className={`blog-command__option${!view.filter ? ' is-active' : ''}`}
                      onClick={() => {
                        onSearchIntent()
                        trackExplorer('explorer_filter_select', { filter_id: 'all' })
                        chooseAllFilters()
                      }}
                      aria-pressed={!view.filter}
                    >
                      {labels.allFilters}
                    </button>
                    {filters.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`blog-command__option${view.filter === f.id ? ' is-active' : ''}`}
                        style={accentStyle(f.color)}
                        onClick={() => {
                          onSearchIntent()
                          trackExplorer('explorer_filter_select', { filter_id: f.id })
                          chooseFilter(f.id)
                        }}
                        aria-pressed={view.filter === f.id}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </section>

                {popularTags.length > 0 && (
                  <section className="blog-command__section">
                    <p className="blog-command__label">{labels.popularTags}</p>
                    <ul className="blog-command__tag-list">
                      {popularTags.map((tg) => (
                        <li key={tg}>
                          <button
                            type="button"
                            className={`blog-command__tag${view.tag === tg ? ' is-active' : ''}`}
                            onClick={() => {
                              onSearchIntent()
                              trackExplorer('explorer_tag_select', { tag: tg })
                              chooseTag(tg)
                            }}
                            aria-pressed={view.tag === tg}
                          >
                            {tg}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </div>
        </div>

        <div className="blog-times" role="group" aria-label={labels.timeLabel}>
          <span aria-hidden="true">{labels.timeLabel}</span>
          {READING_TIMES.map((time) => (
            <button
              key={time}
              type="button"
              onClick={() => {
                onSearchIntent()
                trackExplorer('explorer_time_select', { time })
                chooseTime(time)
              }}
              aria-pressed={view.time === time}
            >
              {labels.times[time]}
            </button>
          ))}
        </div>

        {/* Without JS only real pages help: topics and categories that have a
            static page become links; tags need the script, so they are left out. */}
        <noscript>
          <nav className="blog-filters" aria-label={labels.filtersLabel}>
            {filters.map((f) =>
              f.href ? (
                <a key={f.id} href={f.href} className="blog-chip" style={accentStyle(f.color)}>
                  {f.label}
                </a>
              ) : null,
            )}
          </nav>
        </noscript>

        {searchStatus === 'error' && (
          <p className="blog-explorer__search-status" role="status">
            {searchUnavailableLabel}
          </p>
        )}
      </div>

      {hasFilters ? null : lead}
      {map}
      {hasFilters ? null : listHeading}

      {/* A page change lands here, for the eye and for the keyboard. */}
      <div
        ref={listTopRef}
        className="blog-explorer__scroll-anchor"
        role="group"
        tabIndex={-1}
        aria-label={labels.pagination.page
          .replace('{page}', String(safePage))
          .replace('{total}', String(totalPages))}
      />

      {pageItems.length > 0 ? (
        <>
          <div className="blog-post-list">{pageItems.map((item) => renderItem(item))}</div>

          <BlogPagination
            current={safePage}
            total={totalPages}
            {...(isStaticBrowsing
              ? {
                  basePath: staticPagination.basePath,
                  linkLocale: staticPagination.linkLocale,
                  onNavigate: (page: number) => {
                    trackExplorer('explorer_page_change', { target_page: page })
                  },
                }
              : {
                  onChange: (page: number) => {
                    trackExplorer('explorer_page_change', { target_page: page })
                    changePage(page)
                  },
                })}
            navLabel={labels.pagination.label}
            prevLabel={labels.pagination.prev}
            nextLabel={labels.pagination.next}
            goToPageLabel={labels.pagination.goToPage}
          />
        </>
      ) : (
        <div className="blog-explorer__empty">
          <p className="blog-explorer__empty-title">{labels.noResults}</p>
          <button
            type="button"
            className="blog-explorer__reset"
            onClick={() => {
              trackExplorer('explorer_clear', { clear_kind: 'empty_state' })
              clearAll()
            }}
          >
            {labels.clear}
          </button>
        </div>
      )}
    </div>
  )
}
