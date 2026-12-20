'use client'
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { LuExternalLink } from 'react-icons/lu'
import { Link } from '@/i18n/navigation'
import { useReducedMotion } from '@/components/motion/useReducedMotion'
import type { ProjectType } from '@/app/app.type'
import { track } from '@/lib/analytics'
import {
  MultiTenantDrawing,
  ZeroToPilotDrawing,
  zoneBounds,
  zonePacketPaths,
} from './CapabilityMapDiagram'

export type CaseFileKey = 'logiup' | 'bonbon'
export type CaseFileSource = 'map' | 'hero'

const OPEN_EVENT = 'casefile:open'
// The BonBon story only exists in English and Vietnamese.
const BONBON_NOTE = '/notes/the-quiet-engineering-behind-bonbons-500k-round'

// Project detail (context, stories, the smaller entries' proof lines) is on hold until the
// figures are clearer: the copy stays in messages and shows only under `next dev` for review.
export const SHOW_PROJECT_DETAIL = process.env.NODE_ENV === 'development'

export const caseFileId = (key: CaseFileKey): string => `case-${key}`

// shortcut: module-level, so a client-side return to the page does not re-send views.
const viewedProjects = new Set<string>()
/** `cv_project_view` once per project per page load, shared by case files and the smaller entries. */
export function trackProjectView(project: string): void {
  if (viewedProjects.has(project)) return
  viewedProjects.add(project)
  track('cv_project_view', { project })
}

/** Track the jump; the case file replays its figure once it is in view. */
export function openCaseFile(project: CaseFileKey, source: CaseFileSource): void {
  track('cv_case_file_open', { project, source })
  window.dispatchEvent(new CustomEvent<CaseFileKey>(OPEN_EVENT, { detail: project }))
}

// The decision each figure illustrates, and when (s) the figure reaches it: LogiUP's tenant
// tiles light from 0.2 s (decision 0, tenant in every token), BonBon's kill switch flips at 1.3 s (decision 2).
const CUES: Record<CaseFileKey, { index: number; delay: number }> = {
  logiup: { index: 0, delay: 200 },
  bonbon: { index: 2, delay: 1300 },
}

type Drawing = ComponentType<{ figure: string; live: boolean }>
const CASES: Record<CaseFileKey, { zone: 'multiTenant' | 'zeroToPilot'; Drawing: Drawing }> = {
  logiup: { zone: 'multiTenant', Drawing: MultiTenantDrawing },
  bonbon: { zone: 'zeroToPilot', Drawing: ZeroToPilotDrawing },
}

/** Case-file-only detail on the BonBon drawing: new features ship behind a kill switch. */
function KillSwitch() {
  return (
    <g>
      <rect className="cm-switch case-switch" x={1072} y={160} width={28} height={16} rx={8} />
      <circle className="cm-switch-knob case-knob" cx={1092} cy={168} r={5} />
      <text className="cm-note" x={1064} y={173} textAnchor="end">
        kill switch
      </text>
    </g>
  )
}

/** One pass of packets along the zone's edges; mounted only while the figure plays. */
function PacketsOnce({ paths }: { paths: string[] }) {
  return (
    <g className="cm-packets">
      {paths.map((d, i) => (
        <circle key={d} r={4}>
          <animateMotion dur="1.4s" begin={`${0.25 + i * 0.12}s`} fill="remove" path={d} />
        </circle>
      ))}
    </g>
  )
}

/** `<b>` in CV messages, rendered by t.rich now that precompiled messages have no t.raw (MEP-71). */
export const bold = (chunks: ReactNode) => <b>{chunks}</b>

type Props = { id: CaseFileKey; project: ProjectType }

export default function CaseFile({ id, project }: Props) {
  const projects = useTranslations('Projects')
  const t = (key: string) => projects(`${id}.${key}`)
  const rich = (key: string) => projects.rich(`${id}.${key}`, { b: bold })
  // Precompiled messages have no arrays: list lines are keyed "0", "1", … (MEP-71).
  const lines = (key: string) => {
    const out: string[] = []
    while (projects.has(`${id}.${key}.${out.length}`)) out.push(`${key}.${out.length}`)
    return out
  }
  const labels = useTranslations('Projects.labels')
  const pillars = useTranslations('Summary.pillars')
  const locale = useLocale()
  const reduced = useReducedMotion()
  const figureRef = useRef<HTMLElement>(null)
  const [plays, setPlays] = useState(0)

  const { zone, Drawing } = CASES[id]
  const b = zoneBounds[zone]

  // One observer: the first 50% view counts as a project view and plays the figure;
  // a later "open" from the map or the hero replays it on arrival.
  useEffect(() => {
    const el = figureRef.current
    if (!el) return
    let viewed = false
    let inView = false
    let pending = window.location.hash === `#${caseFileId(id)}`
    const play = () => {
      pending = false
      if (!reduced) setPlays((n) => n + 1)
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= 0.5
        if (!inView) return
        if (!viewed) {
          viewed = true
          trackProjectView(project.name)
          play()
        } else if (pending) play()
      },
      { threshold: [0, 0.5] },
    )
    const onOpen = (event: Event) => {
      if ((event as CustomEvent<CaseFileKey>).detail !== id) return
      pending = true
      if (inView) play()
    }
    io.observe(el)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => {
      io.disconnect()
      window.removeEventListener(OPEN_EVENT, onOpen)
    }
  }, [id, project.name, reduced])

  // The decision cue runs through WAAPI, not CSS: it only exists once JS plays the figure,
  // so it stays out of the homepage's initial stylesheet budget.
  const articleRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const li = plays ? articleRef.current?.querySelector<HTMLElement>('[data-cue]') : null
    if (!li) return
    const css = getComputedStyle(li)
    const tint = `color-mix(in oklab, ${css.getPropertyValue('--accent').trim()} 14%, transparent)`
    const lit = { color: css.getPropertyValue('--fg').trim(), backgroundColor: tint, boxShadow: `0 0 0 4px ${tint}`, borderRadius: '4px' }
    const run = li.animate([{ ...lit, offset: 0.2 }, { ...lit, offset: 0.65 }], {
      duration: 1800,
      delay: CUES[id].delay,
      easing: getComputedStyle(document.documentElement).getPropertyValue('--ease').trim() || 'ease-out',
    })
    return () => run.cancel()
  }, [plays, id])

  const decisions = lines('decisions').map(t)
  const outcome = lines('outcome')
  const stories: string[] = []
  while (projects.has(`${id}.stories.${stories.length}.title`)) stories.push(`stories.${stories.length}`)
  const paragraphs = (key: string) => {
    const out: string[] = []
    while (projects.has(`${id}.${key}.${out.length}`)) out.push(`${key}.${out.length}`)
    return out
  }

  return (
    <article ref={articleRef} id={caseFileId(id)} className="case-file" aria-labelledby={`${caseFileId(id)}-title`}>
      <header className="case-head">
        <h3 id={`${caseFileId(id)}-title`} className="case-name">
          {t('name')} <span className="case-kind">{t('kind')}</span>
        </h3>
        <p className="case-meta">
          <span>{t('role')}</span>
          <span className="case-period">{t('period')}</span>
        </p>
      </header>
      <figure ref={figureRef} className={plays ? 'case-figure is-playing' : 'case-figure'}>
        {/* Remounting the SVG restarts its SMIL timeline and CSS animations for each play. */}
        <svg
          key={plays}
          className="case-svg"
          viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`}
          aria-hidden="true"
          focusable="false"
        >
          <Drawing figure={pillars(`${zone}.figure`)} live={false} />
          {id === 'bonbon' && <KillSwitch />}
          {plays > 0 && <PacketsOnce paths={zonePacketPaths[zone]} />}
        </svg>
      </figure>

      <div className="case-text">
        <dl className="case-spec">
          {SHOW_PROJECT_DETAIL && (
            <>
              <div className="case-row">
                <dt>{labels('context')}</dt>
                <dd>{rich('context')}</dd>
              </div>
              {stories.length > 0 ? (
                // A case told as stories: each row is one problem, the call made and what it changed.
                stories.map((story, i) => {
                  return (
                    <div key={story} className="case-row case-story">
                      <dt data-cue={i === CUES[id].index ? '' : undefined}>{t(`${story}.title`)}</dt>
                      <dd>
                        {paragraphs(`${story}.body`).map((p) => (
                          <p key={p}>{rich(p)}</p>
                        ))}
                      </dd>
                    </div>
                  )
                })
              ) : (
                <>
                  <div className="case-row">
                    <dt>{labels('decisions')}</dt>
                    <dd>
                      <ul className="case-list case-decisions">
                        {decisions.map((line, i) => (
                          <li key={line} data-cue={i === CUES[id].index ? '' : undefined}>
                            {line}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                  <div className="case-row">
                    <dt>{labels('outcome')}</dt>
                    <dd>
                      <ul className="case-list case-outcome">
                        {outcome.map((key) => (
                          <li key={key}>{rich(key)}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                </>
              )}
            </>
          )}
          {/* Only BonBon has public links; a row that says "no link" is not evidence. */}
          {id === 'bonbon' && (
            <div className="case-row">
              <dt>{labels('evidence')}</dt>
              <dd>
                <ul className="case-links">
                  {project.brand && (
                    <li>
                      <a
                        href={project.brand.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          track(
                            'cv_project_website_click',
                            { project: project.name, host: project.brand?.label },
                            { beacon: true },
                          )
                        }
                      >
                        {project.brand.label}
                        <LuExternalLink size={13} aria-hidden="true" />
                      </a>
                    </li>
                  )}
                  {project.evidence?.map((e) => (
                    <li key={e.href}>
                      <a
                        href={e.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          track(
                            'cv_project_evidence_click',
                            { project: project.name, publisher: e.publisher, published_at: e.publishedAt },
                            { beacon: true },
                          )
                        }
                      >
                        {labels('readCoverage', { publisher: e.publisher })}
                        <LuExternalLink size={13} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                  <li>
                    <Link
                      href={BONBON_NOTE}
                      locale={locale === 'vi' ? 'vi' : 'en'}
                      prefetch={false}
                      onClick={() =>
                        track('cv_project_evidence_click', { project: project.name, publisher: 'note' })
                      }
                    >
                      {labels('note')}
                    </Link>
                  </li>
                </ul>
              </dd>
            </div>
          )}
        </dl>
      </div>
    </article>
  )
}
