'use client'
// The fit check: a recruiter pastes a job description (or picks a role) and sees, for each skill it asks for,
// the line on this page that proves it. Read in the browser only; analytics gets counts, never text.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { LuArrowRight, LuCheck, LuCopy, LuShare2, LuX } from 'react-icons/lu'
import { email } from '@/content/social'
import { track } from '@/lib/analytics'
import { matchJob, matchPreset, type FitTerm } from './fit-match'
import { fill, fitWords, type FitWords } from './fit-words'
import { DEFAULT_BRIEF_REFS, composeBrief, refQuote, refSource, resolveRef, reveal, sendBrief, type ShareResult } from './fit-dom'
import './fit-dialog.css'

type Preset = keyof FitWords['presets']
const PRESETS: Preset[] = ['techLead', 'staff', 'fullstack', 'manager']

interface Row {
  ref: string
  el: HTMLElement
  quote: string
  source: string
  terms: FitTerm[]
}

/** Groups terms under the first proof found on the page; terms proven only by the stack list go apart. */
function buildRows(matched: FitTerm[]): { rows: Row[]; listed: FitTerm[] } {
  const rows = new Map<string, Row>()
  const listed: FitTerm[] = []
  for (const term of matched) {
    const ref = term.refs.find((r) => !r.startsWith('stack:') && resolveRef(r))
    if (!ref) {
      listed.push(term)
      continue
    }
    const row = rows.get(ref)
    if (row) row.terms.push(term)
    else {
      const el = resolveRef(ref)!
      rows.set(ref, { ref, el, quote: refQuote(ref, el), source: refSource(ref, el), terms: [term] })
    }
  }
  return { rows: [...rows.values()], listed }
}

interface FitDialogProps {
  locale: string
  source: string
  onClose: () => void
}

export default function FitDialog({ locale, source, onClose }: FitDialogProps) {
  const words = fitWords(locale)
  const label = (term: FitTerm) => words.terms[term.id] ?? term.label
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState('')
  const [preset, setPreset] = useState<Preset | null>(null)
  const [sent, setSent] = useState<ShareResult | null>(null)
  const deferred = useDeferredValue(text)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    track('cv_fit_open', { source })
  }, [source])

  const result = useMemo(
    () => (preset ? matchPreset(preset) : matchJob(deferred)),
    [preset, deferred],
  )
  const { rows, listed } = useMemo(() => buildRows(result.matched), [result])
  const total = result.matched.length + result.gaps.length
  const asked = preset !== null || deferred.trim().length > 0

  // One event per settled result, with counts only.
  useEffect(() => {
    if (!asked) return
    const timer = window.setTimeout(() => {
      track('cv_fit_check', {
        mode: preset ? 'preset' : 'paste',
        preset: preset ?? undefined,
        matched: result.matched.length,
        gaps: result.gaps.length,
        listed: listed.length,
      })
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [asked, preset, result, listed])

  const summary = fill(preset ? words.summaryRole : words.summaryJob, { matched: result.matched.length, total })

  const close = () => dialogRef.current?.close()

  const show = (row: Row) => {
    track('cv_fit_jump', { term: row.terms[0]?.id, proof: row.ref })
    close()
    reveal(row.el)
  }

  const send = async (preferShare: boolean) => {
    const fit = asked && total > 0 ? fill(words.brief.fit, { matched: result.matched.length, total }) : undefined
    const brief = composeBrief(words, asked && rows.length ? rows.map((row) => row.ref) : DEFAULT_BRIEF_REFS, fit)
    const outcome = await sendBrief(brief, preferShare)
    track('cv_brief_copy', { source: 'fit', method: preferShare ? 'share' : 'copy', result: outcome, matched: result.matched.length })
    if (outcome !== 'cancelled') setSent(outcome)
    window.setTimeout(() => setSent(null), 2400)
  }

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  return (
    <dialog ref={dialogRef} className="fit" aria-labelledby="fit-title" onClose={onClose}>
      <div className="fit__head">
        <h2 id="fit-title" className="fit__title">
          {words.title}
        </h2>
        <button type="button" className="fit__close" onClick={close} aria-label={words.close}>
          <LuX size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="fit__body">
        <p className="fit__intro">{words.intro}</p>
        <textarea
          className="fit__input"
          rows={5}
          value={text}
          placeholder={words.placeholder}
          aria-label={words.placeholder}
          onChange={(event) => {
            setText(event.target.value)
            setPreset(null)
          }}
        />
        <div className="fit__presets" role="group" aria-label={words.orPick}>
          <span className="fit__presets-label">{words.orPick}</span>
          {PRESETS.map((key) => (
            <button
              key={key}
              type="button"
              className="fit__chip"
              aria-pressed={preset === key}
              onClick={() => setPreset(preset === key ? null : key)}
            >
              {words.presets[key]}
            </button>
          ))}
        </div>

        <div className="fit__result" aria-live="polite">
          {!asked ? (
            <p className="fit__hint">{words.empty}</p>
          ) : total === 0 ? (
            <p className="fit__hint">{words.none}</p>
          ) : (
            <>
              <p className="fit__summary">
                <span className="fit__meter" aria-hidden="true">
                  <span style={{ width: `${(result.matched.length / total) * 100}%` }} />
                </span>
                {summary}
              </p>
              <ol className="fit__rows">
                {rows.map((row) => (
                  <li key={row.ref} className="fit__row">
                    <p className="fit__terms">
                      {row.terms.map((term) => (
                        <span key={term.id} className="fit__term">
                          <LuCheck size={13} aria-hidden="true" /> {label(term)}
                        </span>
                      ))}
                    </p>
                    <blockquote className="fit__quote">{row.quote}</blockquote>
                    <p className="fit__meta">
                      <span>{row.source}</span>
                      <button type="button" className="fit__show" onClick={() => show(row)}>
                        {words.show} <LuArrowRight size={13} aria-hidden="true" />
                      </button>
                    </p>
                  </li>
                ))}
              </ol>
              {listed.length > 0 && (
                <p className="fit__listed">
                  <span>{words.listed}:</span> {listed.map(label).join(' · ')}
                </p>
              )}
              {result.gaps.length > 0 && (
                <div className="fit__gaps">
                  <h3 className="fit__gaps-title">{words.gapsTitle}</h3>
                  <p>{result.gaps.map(label).join(' · ')}</p>
                  <p className="fit__gaps-note">
                    {words.gapsNote}{' '}
                    <a href={`mailto:${email}`} onClick={() => track('cv_contact_click', { channel: 'email', source: 'fit_gaps' })}>
                      {words.emailMe}
                    </a>
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="fit__foot">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => send(false)}>
          {sent === 'copied' ? <LuCheck size={14} aria-hidden="true" /> : <LuCopy size={14} aria-hidden="true" />}{' '}
          {sent === 'copied' ? words.copied : words.copyBrief}
        </button>
        {canShare && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => send(true)}>
            <LuShare2 size={14} aria-hidden="true" /> {words.share}
          </button>
        )}
        <p className="fit__status" role="status">
          {sent === 'failed' ? words.copyFailed : ''}
        </p>
      </div>
    </dialog>
  )
}
