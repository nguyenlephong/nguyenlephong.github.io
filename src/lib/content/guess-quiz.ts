import data from '@/content/guess-quiz.json' with { type: 'json' }
import type { PlayId } from '@/components/play/figure'
import { articlesBySlug } from '@/lib/content/reading-paths'
import type { ContentHubLocale } from '@/lib/content/route-contract'

export const GUESS_PATH = '/guess'

export interface GuessQuestion {
  id: PlayId
  topic: 'money' | 'work'
  /** The article that asks it. */
  href: string
  title: string
}

export type GuessCopy = (typeof data.copy)['en']

export const guessCopy = (locale: ContentHubLocale): GuessCopy => data.copy[locale]

export function listGuessQuestions(locale: ContentHubLocale): GuessQuestion[] {
  const articles = articlesBySlug(locale)
  return data.questions.map(({ id, topic, slug }) => {
    const article = articles.get(slug)
    if (!article) throw new Error(`Guess question ${id} points to an unpublished article: ${slug}`)
    return { id: id as PlayId, topic: topic as GuessQuestion['topic'], href: article.href, title: article.title }
  })
}
