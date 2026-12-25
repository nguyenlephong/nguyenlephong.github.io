import type { GlobalSearchConfig } from '@/lib/content/search-index'

export interface FoundArticle {
  slug: string
  href: string
  title: string
  minutes: number
}

type Question = { query: string } | { slugs: readonly string[] }
export type ArticleRequest = Question & { id: number; config: GlobalSearchConfig }
export interface ArticleAnswer {
  id: number
  /** Missing when the articles could not be loaded. */
  articles: FoundArticle[] | undefined
}

let worker: Worker | undefined
let asked = 0

/** One worker for the page: it keeps the articles it has loaded. It starts with the first question. */
export function askArticles(config: GlobalSearchConfig, question: Question): Promise<FoundArticle[] | undefined> {
  return new Promise((resolve) => {
    try {
      worker ??= new Worker(new URL('./articles.worker', import.meta.url), { name: 'paths-articles' })
    } catch {
      return resolve(undefined)
    }
    const events = new AbortController()
    const { signal } = events
    const id = ++asked
    const done = (articles: FoundArticle[] | undefined) => {
      events.abort()
      resolve(articles)
    }
    worker.addEventListener('message', ({ data }: MessageEvent<ArticleAnswer>) => data.id === id && done(data.articles), {
      signal,
    })
    worker.addEventListener('error', () => {
      worker = undefined // the next question gets a new one
      done(undefined)
    }, { signal })
    worker.postMessage({ ...question, id, config } satisfies ArticleRequest)
  })
}

export function dismissArticles(): void {
  worker?.terminate()
  worker = undefined
}
