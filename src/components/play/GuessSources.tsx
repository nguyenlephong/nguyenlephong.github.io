import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import type { GuessCopy, GuessQuestion } from '@/lib/content/guess-quiz'
import { fill, type PlayLocale } from './figure'
import type { Shot, Topic } from './guesses'

interface GuessSourcesProps {
  locale: PlayLocale
  copy: GuessCopy
  questions: readonly GuessQuestion[]
  shots: readonly (Shot | undefined)[]
  topic: Topic | undefined
}

/** The articles behind the questions, each with the reader's guess once there is one. */
export default function GuessSources({ locale, copy, questions, shots, topic }: Readonly<GuessSourcesProps>) {
  return (
    <section className="guess__sources" aria-labelledby="guess-sources">
      <h2 id="guess-sources">{copy.sources}</h2>
      {(['money', 'work'] as const)
        .filter((own) => !topic || own === topic)
        .map((group) => (
          <div key={group}>
            <h3>{copy[group]}</h3>
            <ol>
              {questions.map(({ id, topic: own, href, title }, index) => {
                const shot = shots[index]
                return (
                  own === group && (
                    <li key={id} value={index + 1} data-n={index + 1} data-side={shot?.side}>
                      <IntentPrefetchLink href={href} locale={locale} data-cross-link data-source="guess_source">
                        {title}
                      </IntentPrefetchLink>
                      {shot && (
                        <p>
                          <span>{fill(copy.guessed, { n: shot.guess })}</span>
                          <span>{fill(copy.answer, { n: shot.answer })}</span>
                        </p>
                      )}
                    </li>
                  )
                )
              })}
            </ol>
          </div>
        ))}
    </section>
  )
}
