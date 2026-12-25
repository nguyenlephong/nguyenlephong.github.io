// Loads, indexes and searches every article away from the page's own thread.
import { preloadSearch, type SearchEntry } from '@/components/search/search-entries'
import { parseSearchQuery, topMatches } from '@/lib/content/search'
import type { ArticleAnswer, ArticleRequest } from './ask-articles'
import type { OwnStop } from './own-path'

const MOST = 6

const light = ({ slug, href, title, minutes }: SearchEntry): OwnStop => ({ slug, href, title, minutes })

addEventListener('message', async ({ data }: MessageEvent<ArticleRequest>) => {
  const entries = await preloadSearch(data.config)
  const answer: ArticleAnswer = { id: data.id, articles: undefined }
  if (entries && 'query' in data) {
    answer.articles = topMatches(entries, parseSearchQuery(data.query, data.config.locale), MOST).map(light)
  } else if (entries && 'slugs' in data && new Set(entries.map(({ surface }) => surface)).size === 2) {
    // Only a full load can say that an article is gone; half of one counts as not loaded.
    const wanted = new Set(data.slugs)
    answer.articles = entries.filter(({ slug }) => wanted.has(slug)).map(light)
  }
  postMessage(answer)
})
