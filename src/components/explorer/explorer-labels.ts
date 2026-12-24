import type { useTranslations } from 'next-intl'
import type { ExplorerLabels } from './ExplorerShell'

/** Control strings of an archive explorer; `t` is scoped to `Pages.blog` or `Pages.notes`. */
export function explorerLabels(
  t: ReturnType<typeof useTranslations>,
  allFilters: string,
): ExplorerLabels {
  return {
    searchPlaceholder: t('controls.searchPlaceholder'),
    searchLabel: t('controls.searchLabel'),
    clearSearch: t('controls.clearSearch'),
    filtersLabel: t('controls.filtersLabel'),
    clear: t('controls.clear'),
    allFilters,
    popularTags: t('controls.popularTags'),
    timeLabel: t('controls.timeLabel'),
    times: { '5': t('controls.time5'), '10': t('controls.time10'), more: t('controls.timeMore') },
    noResults: t('controls.noResults'),
    results: (count) => t('controls.results', { count }),
    searching: t('controls.searching'),
    pagination: {
      label: t('controls.pagination.label'),
      prev: t('controls.pagination.prev'),
      next: t('controls.pagination.next'),
      goToPage: t('controls.pagination.goToPage', { page: '{page}' }),
      page: t('controls.pagination.pageLabel', { page: '{page}', total: '{total}' }),
    },
  }
}
