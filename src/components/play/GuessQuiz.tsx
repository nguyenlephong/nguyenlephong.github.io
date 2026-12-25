'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import { track } from '@/lib/analytics'
import type { GuessCopy, GuessQuestion } from '@/lib/content/guess-quiz'
import { fill, type PlayLocale } from './figure'
import { answerOf, FIGURES } from './figures'
import { pulseAt, showHills } from './field/field-link'
import type { Hill } from './field/field-state'
import GuessField from './field/GuessField'
import { clearGuesses, heightOf, loadGuesses, missOf, sideOf, withGuess, type Guesses } from './guesses'
import PlayFigure from './PlayFigure'
import text from './play-text.json'
import SendButton from './SendButton'

interface GuessQuizProps {
  locale: PlayLocale
  copy: GuessCopy
  questions: readonly GuessQuestion[]
  /** The page heading, which shares its row with the line of dots on wide screens. */
  children: ReactNode
}

const JUMP = { near: 'jumpNear', low: 'jumpLow', high: 'jumpHigh' } as const

/** Every guess figure, one at a time, beside a line that shows how far off each guess was. */
export default function GuessQuiz({ locale, copy, questions, children }: Readonly<GuessQuizProps>) {
  const [guesses, setGuesses] = useState<Guesses>({})
  /** Index of the question shown; the result comes after the last one. */
  const [at, setAt] = useState(0)
  const quiz = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const count = questions.length

  useEffect(() => {
    // Guesses made on an article, or on an earlier visit, are already on the line.
    const frame = window.requestAnimationFrame(() => {
      const saved = loadGuesses(locale)
      const open = questions.findIndex(({ id }) => !(id in saved))
      setGuesses(saved)
      setAt(open < 0 ? questions.length : open)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [locale, questions])

  const shots = questions.map(({ id }) => {
    const guess = guesses[id]
    if (guess === undefined) return undefined
    const { guess: scale } = FIGURES[id](locale)
    const answer = answerOf(id, locale)
    const miss = missOf(guess, answer, scale)
    const share = (value: number) => (value - scale.min) / (scale.max - scale.min)
    return {
      miss,
      side: sideOf(miss),
      guess: scale.show(guess),
      answer: scale.show(answer),
      from: share(guess),
      to: share(answer),
    }
  })
  const tally = (side: 'near' | 'low' | 'high') => shots.filter((shot) => shot?.side === side).length
  const score = { near: tally('near'), low: tally('low'), high: tally('high') }
  const done = shots.filter(Boolean).length
  const of = (topic: GuessQuestion['topic'], near: boolean) =>
    questions.filter((question, index) => question.topic === topic && (!near || shots[index]?.side === 'near')).length
  const counts = {
    ...score,
    done,
    count,
    money: of('money', false),
    moneyNear: of('money', true),
    work: of('work', false),
    workNear: of('work', true),
  }
  const said = (template: string) =>
    fill(template, Object.fromEntries(Object.entries(counts).map(([key, n]) => [key, String(n)])))
  const widest = shots.reduce(
    (far, shot, index) => (Math.abs(shot?.miss ?? 0) > Math.abs(shots[far]?.miss ?? 0) ? index : far),
    0,
  )

  const go = (index: number) => {
    setAt(index)
    if (index === count) track('guess_finish', score)
    // The old question is gone, so the reader starts at the top of the new one.
    window.requestAnimationFrame(() => {
      stage.current?.focus({ preventScroll: true })
      // Wide screens show the line of dots above the question, so both come into view.
      const wide = window.matchMedia('(min-width: 960px)').matches
      const top = wide ? quiz.current : stage.current
      top?.scrollIntoView({ block: 'start' })
    })
  }

  const question = questions[at]
  const shot = shots[at]
  const answered = Boolean(shot)

  /** From a share of the slider to a share of the window, which is all the ground behind the page knows. */
  const across = (share: number, inset = 13) => {
    const box = stage.current?.getBoundingClientRect()
    return box ? (box.left + inset + share * (box.width - inset * 2)) / window.innerWidth : share
  }
  const aim = (share: number) => showHills([{ x: across(share), height: 0.62, width: 0.075 }])

  // The ground stands up where the guess is, walks to the answer, and ends as all twelve misses side by side.
  const ground = !question ? 'done' : shot ? `${shot.from} ${shot.to}` : question.id
  useEffect(() => {
    if (!question) {
      showHills(
        shots.map(
          (each, index): Hill => ({ x: across((index + 0.5) / count, 0), height: heightOf(each?.miss ?? 0) * 0.7, width: 0.03 }),
        ),
      )
      return
    }
    if (!shot) {
      const { guess } = FIGURES[question.id](locale)
      aim((guess.start - guess.min) / (guess.max - guess.min))
      return
    }
    const answer = across(shot.to)
    showHills([
      { x: answer, height: 0.8, width: 0.075 },
      { x: across(shot.from), height: 0.26, width: 0.04 },
    ])
    const landed = window.setTimeout(() => pulseAt(answer, shot.side === 'near' ? 1 : 0.35), 650)
    return () => window.clearTimeout(landed)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `ground` stands for everything read here
  }, [ground])

  /** The next open question, going round; past the end when none is left. */
  const next =
    Array.from({ length: count - 1 }, (_, step) => (at + step + 1) % count).find((index) => !shots[index]) ?? count

  return (
    <div className="guess__quiz" data-done={!question || undefined} ref={quiz}>
      <GuessField />
      {children}
      <div className="guess__stage" ref={stage} tabIndex={-1}>
        {question ? (
          <>
            <PlayFigure
              key={question.id}
              id={question.id}
              locale={locale}
              quiz={{
                href: question.href,
                given: guesses[question.id],
                onAim: aim,
                onGuess: (guess) => setGuesses((current) => withGuess(current, question.id, guess)),
              }}
            />
            {!answered && next !== count && (
              <button type="button" className="play__reset guess__skip" onClick={() => go(next)}>
                {copy.skip}
              </button>
            )}
            {answered && (
              <div className="guess__go">
                <button type="button" className="play__show" onClick={() => go(next)}>
                  {next === count ? copy.finish : copy.next}
                </button>
              </div>
            )}
            {answered && (
              <IntentPrefetchLink
                href={question.href}
                locale={locale}
                className="guess__read"
                data-cross-link
                data-source="guess_read"
              >
                {fill(copy.read, { title: question.title })}
              </IntentPrefetchLink>
            )}
          </>
        ) : (
          <div className="play guess__result">
            <p className="play__big">
              <b>{score.near}</b>
              {said(copy.score)}
            </p>
            <div>
              <p className="guess__topics">{said(copy.topics)}</p>
              <p className="play__rest">{score.near === count ? copy.all : said(copy.rest)}</p>
              {score.near < count && (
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
            <div className="guess__next">
              <SendButton
                what="quiz"
                main
                message={() => `${said(copy.sendText)} ${window.location.origin}${window.location.pathname}`}
                words={{ ...text[locale].common, send: copy.send }}
              />
              <button
                type="button"
                className="play__reset"
                onClick={() => {
                  clearGuesses(locale)
                  setGuesses({})
                  go(0)
                }}
              >
                {copy.again}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="guess__board">
        <div className="guess__line">
          <span className="guess__side">{copy.high}</span>
          <span className="guess__side">{copy.low}</span>
          {!question && (
            <svg className="guess__trace" viewBox={`0 0 ${count} 2`} preserveAspectRatio="none" aria-hidden="true">
              <polyline points={shots.map((shot, index) => `${index + 0.5},${1 - heightOf(shot?.miss ?? 0)}`).join(' ')} />
            </svg>
          )}
          <ol>
            {shots.map((shot, index) => (
              <li key={questions[index]!.id}>
                <button
                  type="button"
                  aria-label={fill(copy[shot ? JUMP[shot.side] : 'jump'], { n: String(index + 1) })}
                  aria-current={index === at ? 'step' : undefined}
                  data-side={shot?.side}
                  style={{ '--miss': heightOf(shot?.miss ?? 0) } as React.CSSProperties}
                  onClick={() => go(index)}
                />
              </li>
            ))}
          </ol>
        </div>
        <p className="guess__status" role="status">
          {question ? said(done ? copy.status : copy.start) : copy.line}
        </p>
      </div>

      <section className="guess__sources" aria-labelledby="guess-sources">
        <h2 id="guess-sources">{copy.sources}</h2>
        {(['money', 'work'] as const).map((topic) => (
          <div key={topic}>
            <h3>{copy[topic]}</h3>
            <ol>
              {questions.map(({ id, topic: own, href, title }, index) => {
                const shot = shots[index]
                return (
                  own === topic && (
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
    </div>
  )
}
