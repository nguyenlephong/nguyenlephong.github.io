import type { CSSProperties } from 'react'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import type { GuessCopy, GuessQuestion } from '@/lib/content/guess-quiz'
import BlindCrowd from './BlindCrowd'
import { fill, type PlayLocale } from './figure'
import { calibrate, heightOf, packGuesses, type Guesses, type Shot, type Topic } from './guesses'
import text from './play-text.json'
import SaveCard from './SaveCard'
import SendButton from './SendButton'

interface GuessResultProps {
  locale: PlayLocale
  copy: GuessCopy
  questions: readonly GuessQuestion[]
  shots: readonly (Shot | undefined)[]
  /** How the reader did against the person who sent the link. */
  theirs: readonly { won: boolean; lost: boolean }[] | undefined
  topic: Topic | undefined
  sureness: Guesses
  near: number
  lead: string
  /** Fills a line of copy with the counts of this run. */
  said: (template: string) => string
  onAgain: () => void
  onRetry: () => void
}

/** What twelve guesses, or one topic of them, say about the reader. */
export default function GuessResult(props: Readonly<GuessResultProps>) {
  const { locale, copy, questions, shots, theirs, topic, sureness, near, lead, said, onAgain, onRetry } = props
  const count = questions.length
  const widest = shots.reduce(
    (far, shot, index) => (Math.abs(shot?.miss ?? 0) > Math.abs(shots[far]?.miss ?? 0) ? index : far),
    0,
  )
  const bets = calibrate(
    questions.map(({ id }, index) => ({ sure: sureness[id], near: shots[index]?.side === 'near' })),
  )

  return (
    <div className="play guess__result">
      <p className="play__big">
        <b>{near}</b>
        {said(copy.score)}
      </p>
      <div>
        <p className="guess__topics">{lead}</p>
        {theirs && (
          <p className="guess__rival">
            {fill(copy.rivalWon, {
              won: String(theirs.filter(({ won }) => won).length),
              lost: String(theirs.filter(({ lost }) => lost).length),
            })}
          </p>
        )}
        <p className="play__rest">{near === count ? copy.all : said(copy.rest)}</p>
        {near < count && (
          <p className="play__rest">
            {fill(copy.widest, { guess: shots[widest]!.guess, answer: shots[widest]!.answer })}{' '}
            <IntentPrefetchLink
              href={questions[widest]!.href}
              locale={locale}
              className="guess__read"
              data-cross-link
              data-source="guess_widest"
            >
              {questions[widest]!.title}
            </IntentPrefetchLink>
          </p>
        )}
      </div>
      {bets.rows.length > 0 && (
        <div className="guess__bets">
          <h2>{copy.sureTitle}</h2>
          <dl>
            {bets.rows.map(({ sure: level, total, near }) => (
              <div key={level} style={{ '--share': near / total } as CSSProperties}>
                <dt>{copy[`sure${level}`]}</dt>
                <dd>{fill(copy.sureRow, { near: String(near), total: String(total) })}</dd>
              </div>
            ))}
          </dl>
          {bets.verdict && <p>{copy[bets.verdict]}</p>}
        </div>
      )}
      <BlindCrowd
        locale={locale}
        copy={copy}
        answers={shots.map((each) => each?.to ?? 0)}
        mine={shots.reduce((sum, each) => sum + Math.abs(each?.miss ?? 0), 0) / count}
      />
      <div className="guess__next">
        <SendButton
          what="quiz"
          main
          message={() =>
            `${said(copy.rivalText)} ${window.location.origin}${window.location.pathname}${packGuesses({ topic, shares: shots.map((each) => each?.from ?? 0) })}`
          }
          words={{ ...text[locale].common, send: copy.rivalSend }}
        />
        <SaveCard
          words={{ save: copy.cardSave, busy: copy.cardBusy, failed: copy.cardFailed }}
          card={() => ({
            shots: shots.map((each) => ({ height: heightOf(each?.miss ?? 0), near: each?.side === 'near' })),
            words: {
              title: copy.title,
              score: String(near),
              outOf: said(copy.score),
              lead: lead,
              site: `${window.location.host}/${locale}/guess`,
              high: copy.high,
              low: copy.low,
            },
          })}
        />
        <button type="button" className="play__reset" onClick={onAgain}>
          {copy.again}
        </button>
        {near < count && (
          <button type="button" className="play__reset" onClick={onRetry}>
            {said(copy.againAsk)}
          </button>
        )}
      </div>
    </div>
  )
}
