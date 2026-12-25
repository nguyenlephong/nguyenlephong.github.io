'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { track } from '@/lib/analytics'
import ComboMap from './ComboMap'
import { fill, type PlayId, type PlayLocale } from './figure'
import { FIGURES } from './figures'
import { missOf, saveGuess, sideOf } from './guesses'
import text from './play-text.json'
import SendButton from './SendButton'
import './play.css'

interface RangeProps {
  id: string
  label: string
  value: number
  shown: string
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  onEnter?: () => void
}

/** "98 triệu": the number and its unit apart, so the quiz can set the number large. */
function Amount({ shown }: Readonly<{ shown: string }>) {
  const digits = /^[\d.,]+/.exec(shown)?.[0] ?? ''
  return (
    <>
      <b>{digits}</b>
      {shown.slice(digits.length)}
    </>
  )
}

function Range({ id, label, value, shown, min, max, step, onChange, onEnter }: Readonly<RangeProps>) {
  return (
    <div className="play__range">
      <label htmlFor={id}>{label}</label>
      <span aria-hidden="true">
        <Amount shown={shown} />
      </span>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={shown}
        style={{ '--p': (value - min) / (max - min) } as React.CSSProperties}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        onKeyDown={(event) => event.key === 'Enter' && !event.repeat && onEnter?.()}
      />
    </div>
  )
}

/** Same length as the dot's trip in guess.css, so the number and the dot arrive together. */
const ROLL_MS = 1100

/** The answer on the quiz page, counted up or down from the guess the reader has just made. */
function Roll({ from, to, show }: Readonly<{ from: number; to: number; show: (value: number) => string }>) {
  const [value, setValue] = useState(from)

  useEffect(() => {
    if (from === to) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const digits = Number.isInteger(to) ? 1 : 10
    let begun: number | undefined
    let frame = window.requestAnimationFrame(function tick(now) {
      begun ??= now
      const part = still ? 1 : Math.min(1, (now - begun) / ROLL_MS)
      const eased = part === 1 ? 1 : 1 - 2 ** (-10 * part)
      setValue(Math.round((from + (to - from) * eased) * digits) / digits)
      if (part < 1) frame = window.requestAnimationFrame(tick)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [from, to])

  return <Amount shown={show(value)} />
}

interface PlayFigureProps {
  id: PlayId
  locale: PlayLocale
  /** Set on the quiz page, where the article is a link away and an earlier guess may exist. */
  quiz?: {
    href: string
    given: number | undefined
    /** A second try, after the answer was seen: it is not saved over the first guess. */
    again: boolean
    onGuess: (guess: number) => void
    /** Where the slider stands, as a share of it, while the reader is still guessing. */
    onAim: (share: number) => void
    /** Shown between the slider and the button. */
    bet: ReactNode
    sure: number | undefined
    /** Another player's guess at this question, shown with the answer. */
    rival: { value: number; says: string } | undefined
    /** Names the map of every answer over the first two sliders. */
    combos: { title: string; note: string; alt: string }
  }
}

/** A question from the article: guess the answer, see it, then run the same sum on other numbers. */
export default function PlayFigure({ id, locale, quiz }: Readonly<PlayFigureProps>) {
  const figure = FIGURES[id](locale)
  const words = text[locale].common
  const base = useId()
  const [guess, setGuess] = useState(quiz?.given ?? figure.guess.start)
  const [values, setValues] = useState(figure.start)
  const [open, setOpen] = useState(quiz?.given !== undefined)
  const [width, setWidth] = useState(0)
  /** The answer has just been asked for, not brought back from an earlier visit. */
  const [fresh, setFresh] = useState(false)
  const answerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<HTMLDivElement>(null)
  const played = useRef(false)

  useEffect(() => {
    const box = chartRef.current
    if (!open || !box) return
    // The button the reader pressed is gone, so focus moves to what it opened.
    answerRef.current?.focus({ preventScroll: true })
    const watch = new ResizeObserver(() => setWidth(box.clientWidth))
    watch.observe(box)
    return () => watch.disconnect()
  }, [open])

  const { min, max, step, show } = figure.guess
  const at = (value: number) => ((value - min) / (max - min)) * 100
  const answer = figure.run(figure.start).answer
  const rounded = Math.round(answer * 10) / 10
  const side = sideOf(missOf(guess, answer, figure.guess))
  const gap = side === 'near' ? 'close' : side

  const change = (next: Record<string, number>) => {
    setValues((current) => ({ ...current, ...next }))
    if (played.current) return
    played.current = true
    track('article_play', { figure: id, action: 'change' })
  }

  const reveal = () => {
    setOpen(true)
    setFresh(true)
    saveGuess(locale, id, guess)
    quiz?.onGuess(guess)
    track('article_play', { figure: id, action: 'guess', gap, place: quiz ? (quiz.again ? 'again' : 'quiz') : 'article', sure: quiz?.sure })
  }

  const now = figure.run(values)
  const { toggle } = figure
  const changed = Object.entries(figure.start).some(([key, value]) => values[key] !== value)

  return (
    <section className="play" id={quiz ? undefined : 'guess'} data-fresh={fresh || undefined} aria-labelledby={`${base}-q`}>
      <p className="play__question" id={`${base}-q`}>
        {figure.question}
      </p>

      {open ? (
        <>
          <div className="play__scale" ref={answerRef} tabIndex={-1}>
            <p className="play__verdict">{words[gap]}</p>
            {quiz && (
              <p className="play__big" aria-hidden="true">
                <Roll from={fresh ? guess : rounded} to={rounded} show={show} />
              </p>
            )}
            <div
              className="play__track"
              aria-hidden="true"
              data-near={side === 'near' || undefined}
              style={{ '--from': `${at(guess)}%` } as React.CSSProperties}
            >
              <i style={{ left: `${Math.min(at(guess), at(answer))}%`, width: `${Math.abs(at(answer) - at(guess))}%` }} />
              <b style={{ left: `${at(guess)}%` }} />
              {quiz?.rival && <b style={{ left: `${at(quiz.rival.value)}%` }} data-rival />}
              <b style={{ left: `${at(answer)}%` }} data-answer />
            </div>
            <p className="play__legend" data-over={guess > answer || undefined}>
              <span>
                {words.guess}: {show(guess)}
              </span>
              {quiz?.rival && <span data-rival>{quiz.rival.says}</span>}
              <span data-answer>
                {words.answer}: {show(rounded)}
              </span>
            </p>
          </div>

          <div className="play__result" aria-live="polite">
            <p className="play__lead">{now.lead}</p>
            {now.rest && <p className="play__rest">{now.rest}</p>}
          </div>
          <div className="play__canvas" ref={chartRef}>
            {width > 0 && now.chart(width)}
          </div>

          <div className="play__controls" role="group" aria-labelledby={`${base}-try`}>
            <div className="play__try">
              <p id={`${base}-try`}>{words.try}</p>
              <button type="button" className="play__reset" disabled={!changed} onClick={() => {
                // The button hides itself, so focus goes back to the answer.
                setValues(figure.start)
                answerRef.current?.focus()
              }}>
                {words.reset}
              </button>
            </div>
            {figure.sliders.map(({ key, show: format, ...slider }) => (
              <Range
                key={key}
                id={`${base}-${key}`}
                {...slider}
                value={values[key]!}
                shown={format(values[key]!)}
                onChange={(value) => change({ [key]: value })}
              />
            ))}
            {toggle && (
              <label className="play__toggle">
                <input
                  type="checkbox"
                  checked={values[toggle.key] === 1}
                  onChange={(event) => change({ [toggle.key]: event.target.checked ? 1 : 0 })}
                />
                {toggle.label}
              </label>
            )}
            {quiz && (
              <ComboMap
                id={id}
                locale={locale}
                across={figure.sliders[0]!}
                up={figure.sliders[1]!}
                values={values}
                words={quiz.combos}
                onPick={change}
              />
            )}
          </div>

          <div className="play__more">
            <SendButton
              what={id}
              message={() => {
                const page = quiz ? `/${locale}${quiz.href}` : window.location.pathname
                return `${figure.question} ${window.location.origin}${page}#guess`
              }}
              words={words}
            />
            {!quiz && (
              // Article pages mount no PageTracker, so `data-cross-link` would never be counted here.
              <a
                href={`/${locale}/guess`}
                onClick={() =>
                  track('content_cross_link_click', {
                    page_type: 'article',
                    source: 'play_more',
                    destination: `/${locale}/guess`,
                  })
                }
              >
                {fill(words.more, { n: String(Object.keys(FIGURES).length - 1) })}
              </a>
            )}
          </div>
        </>
      ) : (
        <div className="play__ask">
          <Range
            id={`${base}-guess`}
            label={words.guess}
            min={min}
            max={max}
            step={step}
            value={guess}
            shown={show(guess)}
            onChange={(value) => {
              setGuess(value)
              quiz?.onAim((value - min) / (max - min))
            }}
            onEnter={reveal}
          />
          {quiz && (
            <p className="play__ends" aria-hidden="true">
              <span>{show(min)}</span>
              <span>{show(max)}</span>
            </p>
          )}
          {quiz?.bet}
          <button type="button" className="play__show" onClick={reveal}>
            {words.show}
          </button>
        </div>
      )}
    </section>
  )
}
