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
import { calibrate, clearGuesses, heightOf, loadGuesses, loadSureness, missOf, packGuesses, saveSureness, sideOf, unpackGuesses, withGuess, type Challenge, type Guesses, type Sure, type Topic } from './guesses'
import BlindCrowd from './BlindCrowd'
import { valueAt } from './lab/combos'
import PlayFigure from './PlayFigure'
import text from './play-text.json'
import SaveCard from './SaveCard'
import SendButton from './SendButton'
import { hum, slide, startSound, stopSound } from './sound'

interface GuessQuizProps {
  locale: PlayLocale
  copy: GuessCopy
  questions: readonly GuessQuestion[]
  /** The page heading, which shares its row with the line of dots on wide screens. */
  children: ReactNode
}

/** The surer the reader, the narrower and taller the hill under the guess. */
const PEAK = [
  { height: 0.42, width: 0.15 },
  { height: 0.62, width: 0.075 },
  { height: 0.86, width: 0.034 },
] as const

const JUMP = { near: 'jumpNear', low: 'jumpLow', high: 'jumpHigh' } as const

const questionsOn = (all: readonly GuessQuestion[], topic: Topic | undefined) =>
  topic ? all.filter((question) => question.topic === topic) : all

/** The first question without a guess; past the end, where the result is, when there is none. */
const firstOpen = (questions: readonly GuessQuestion[], guesses: Guesses) => {
  const open = questions.findIndex(({ id }) => !(id in guesses))
  return open < 0 ? questions.length : open
}

/** Every guess figure, one at a time, beside a line that shows how far off each guess was. */
export default function GuessQuiz({ locale, copy, questions: all, children }: Readonly<GuessQuizProps>) {
  const [guesses, setGuesses] = useState<Guesses>({})
  /** How sure the reader was, by question; the open question's choice is here before it is saved. */
  const [sureness, setSureness] = useState<Guesses>({})
  /** A second try at the questions missed the first time. Not saved: the first guess is the one that counts. */
  const [second, setSecond] = useState<Guesses>()
  /** Someone else's guesses, brought by the link: places on the sliders, in question order. */
  const [rival, setRival] = useState<Challenge>()
  /** One topic only, or every question. */
  const [topic, setTopic] = useState<Topic>()
  /** Where the slider of the open question stands. */
  const aimed = useRef<number>(undefined)
  /** Index of the question shown; the result comes after the last one. */
  const [at, setAt] = useState(0)
  /** Off until asked for, on every visit. */
  const [sound, setSound] = useState(false)
  const quiz = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const questions = questionsOn(all, topic)
  const count = questions.length

  useEffect(() => {
    // Guesses made on an article, or on an earlier visit, are already on the line.
    const enter = (challenge: Challenge | undefined) => {
      const saved = loadGuesses(locale)
      setGuesses(saved)
      setSureness(loadSureness(locale))
      setSecond(undefined)
      setRival(challenge)
      setTopic(challenge?.topic)
      setAt(firstOpen(questionsOn(all, challenge?.topic), saved))
    }
    const linked = () => unpackGuesses(window.location.hash, (own) => questionsOn(all, own).length)
    const frame = window.requestAnimationFrame(() => enter(linked()))
    // A challenge link pasted into a tab that is already here only changes the hash.
    const challenged = () => {
      const challenge = linked()
      if (challenge) enter(challenge)
    }
    window.addEventListener('hashchange', challenged)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('hashchange', challenged)
    }
  }, [locale, all])

  useEffect(() => stopSound, [])

  const shotsOf = (from: Guesses) => questions.map(({ id }) => {
    const guess = from[id]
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
  const first = shotsOf(guesses)
  const missed = questions.filter((_, index) => first[index]?.side !== 'near')
  /** The first guesses, or in a second try the close ones of them with the new guesses beside. */
  const played: Guesses = second
    ? { ...Object.fromEntries(Object.entries(guesses).filter(([id]) => !missed.some((each) => each.id === id))), ...second }
    : guesses
  const shots = second ? shotsOf(played) : first
  const tally = (side: 'near' | 'low' | 'high') => shots.filter((shot) => shot?.side === side).length
  const score = { near: tally('near'), low: tally('low'), high: tally('high') }
  const done = shots.filter(Boolean).length
  const of = (own: Topic, near: boolean) =>
    questions.filter((question, index) => question.topic === own && (!near || shots[index]?.side === 'near')).length
  const counts = {
    ...score,
    done,
    count,
    all: all.length,
    missed: missed.length,
    first: count - missed.length,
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
    if (index === count) track('guess_finish', { ...score, again: Boolean(second), topic: topic ?? 'all' })
    toTop()
  }
  /** The old question is gone, so the reader starts at the top of the new one. */
  const toTop = () =>
    window.requestAnimationFrame(() => {
      stage.current?.focus({ preventScroll: true })
      // Wide screens show the line of dots above the question, so both come into view.
      const wide = window.matchMedia('(min-width: 960px)').matches
      const top = wide ? quiz.current : stage.current
      top?.scrollIntoView({ block: 'start' })
    })

  /** What the other player set the slider to, and how that went against the reader. */
  const theirs = (rival?.topic === topic ? rival?.shares : undefined)?.map((share, index) => {
    const { guess: scale } = FIGURES[questions[index]!.id](locale)
    const value = valueAt(scale, share)
    const miss = missOf(value, answerOf(questions[index]!.id, locale), scale)
    const mine = shots[index]?.miss
    // Under half a percent of the slider is a draw: the link rounds that much away.
    const gap = mine === undefined ? 0 : Math.abs(miss) - Math.abs(mine)
    return { value, miss, says: fill(copy.rivalGuess, { n: scale.show(value) }), won: gap > 0.005, lost: gap < -0.005 }
  })
  const theirNear = theirs?.filter(({ miss }) => sideOf(miss) === 'near').length ?? 0

  const question = questions[at]
  const shot = shots[at]
  const answered = Boolean(shot)

  /** From a share of the slider to a share of the window, which is all the ground behind the page knows. */
  const across = (share: number, inset = 13) => {
    const box = stage.current?.getBoundingClientRect()
    return box ? (box.left + inset + share * (box.width - inset * 2)) / window.innerWidth : share
  }
  const sure = question && (sureness[question.id] as Sure | undefined)
  const aim = (share: number, level: Sure = sure ?? 1) => {
    aimed.current = share
    showHills([{ x: across(share), ...PEAK[level] }])
  }
  const bets = calibrate(questions.map(({ id }, index) => ({ sure: sureness[id], near: shots[index]?.side === 'near' })))

  // The ground stands up where the guess is, walks to the answer, and ends as all twelve misses side by side.
  const ground = !question ? `done ${topic} ${Boolean(second)}` : shot ? `${shot.from} ${shot.to}` : question.id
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

  const topics = topic ? copy[`topic${topic}`] : copy.topics
  const pick = (own: Topic | undefined) => {
    track('guess_topic', { topic: own ?? 'all' })
    setTopic(own)
    setSecond(undefined)
    setAt(firstOpen(questionsOn(all, own), guesses))
  }

  /** The next open question, going round; past the end when none is left. */
  const next =
    Array.from({ length: count - 1 }, (_, step) => (at + step + 1) % count).find((index) => !shots[index]) ?? count

  return (
    <div className="guess__quiz" data-done={!question || undefined} ref={quiz}>
      <GuessField />
      {children}
      <div className="guess__stage" ref={stage} tabIndex={-1}>
        {second && question && !answered && <p className="guess__rival">{copy.againIntro}</p>}
        {theirs && !second && question && done === (answered ? 1 : 0) && (
          <p className="guess__rival">{fill(copy.rivalIntro, { near: String(theirNear), count: String(count) })}</p>
        )}
        {question ? (
          <>
            <PlayFigure
              key={question.id}
              id={question.id}
              locale={locale}
              quiz={{
                href: question.href,
                given: played[question.id],
                again: Boolean(second),
                onAim: (share) => {
                  aim(share)
                  hum(share)
                },
                sure,
                rival: second ? undefined : theirs?.[at],
                combos: { title: copy.combosTitle, note: copy.combosNote, alt: copy.combosAlt },
                bet: !second && (
                  <fieldset className="guess__sure">
                    <legend>{copy.sureAsk}</legend>
                    {([0, 1, 2] as const).map((level) => (
                      <label key={level}>
                        <input
                          type="radio"
                          name="sure"
                          checked={sure === level}
                          onChange={() => {
                            setSureness((current) => ({ ...current, [question.id]: level }))
                            if (aimed.current !== undefined) aim(aimed.current, level)
                          }}
                        />
                        {copy[`sure${level}`]}
                      </label>
                    ))}
                  </fieldset>
                ),
                onGuess: (guess) => {
                  const mine = shotsOf({ [question.id]: guess })[at]!
                  slide(mine.from, mine.to, mine.side === 'near')
                  if (second) return setSecond(withGuess(second, question.id, guess))
                  setGuesses((current) => withGuess(current, question.id, guess))
                  if (sure !== undefined) saveSureness(locale, question.id, sure)
                },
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
        ) : second ? (
          <div className="play guess__result">
            <p className="play__big">
              <b>{score.near - counts.first}</b>
              {said(copy.againScore)}
            </p>
            <div>
              <p className="guess__topics">{said(copy.againRest)}</p>
              <button
                type="button"
                className="play__reset"
                onClick={() => {
                  setSecond(undefined)
                  toTop()
                }}
              >
                {copy.againBack}
              </button>
            </div>
          </div>
        ) : (
          <div className="play guess__result">
            <p className="play__big">
              <b>{score.near}</b>
              {said(copy.score)}
            </p>
            <div>
              <p className="guess__topics">{said(topics)}</p>
              {theirs && (
                <p className="guess__rival">
                  {fill(copy.rivalWon, {
                    won: String(theirs.filter(({ won }) => won).length),
                    lost: String(theirs.filter(({ lost }) => lost).length),
                  })}
                </p>
              )}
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
            {bets.rows.length > 0 && (
              <div className="guess__bets">
                <h2>{copy.sureTitle}</h2>
                <dl>
                  {bets.rows.map(({ sure: level, total, near }) => (
                    <div key={level} style={{ '--share': near / total } as React.CSSProperties}>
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
                    score: String(score.near),
                    outOf: said(copy.score),
                    lead: said(topics),
                    site: `${window.location.host}/${locale}/guess`,
                    high: copy.high,
                    low: copy.low,
                  },
                })}
              />
              <button
                type="button"
                className="play__reset"
                onClick={() => {
                  clearGuesses(locale, questions.map(({ id }) => id))
                  setGuesses(loadGuesses(locale))
                  setSureness(loadSureness(locale))
                  go(0)
                }}
              >
                {copy.again}
              </button>
              {missed.length > 0 && (
                <button
                  type="button"
                  className="play__reset"
                  onClick={() => {
                    setSecond({})
                    go(questions.indexOf(missed[0]!))
                  }}
                >
                  {said(copy.againAsk)}
                </button>
              )}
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
              {theirs && (
                <polyline data-rival points={theirs.map(({ miss }, index) => `${index + 0.5},${1 - heightOf(miss)}`).join(' ')} />
              )}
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
        <div className="guess__tools">
        <fieldset className="guess__sure">
          <legend>{copy.topicAsk}</legend>
          {([undefined, 'money', 'work'] as const).map((own) => (
            <label key={own ?? 'all'}>
              <input type="radio" name="topic" checked={topic === own} onChange={() => pick(own)} />
              {own ? copy[`pick${own}`] : said(copy.topicAll)}
            </label>
          ))}
        </fieldset>
        <p className="guess__sure">
          <label title={copy.sound}>
            <input
              type="checkbox"
              aria-label={copy.sound}
              checked={sound}
              onChange={({ target }) => {
                if (!target.checked) stopSound()
                setSound(target.checked && startSound())
                track('guess_sound', { on: target.checked })
              }}
            />
            <span aria-hidden="true">♪</span>
          </label>
        </p>
        </div>
      </div>

      <section className="guess__sources" aria-labelledby="guess-sources">
        <h2 id="guess-sources">{copy.sources}</h2>
        {(['money', 'work'] as const).filter((own) => !topic || own === topic).map((group) => (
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
    </div>
  )
}
