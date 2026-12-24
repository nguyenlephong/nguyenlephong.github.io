'use client'

import { useEffect, useRef, useState, type MouseEvent } from 'react'
import type { AppShowcaseItem } from '@/app/[locale]/(site)/apps/apps.data'
import { HOVER_OK, loadGsap, MOTION_OK } from '@/components/motion/loadGsap'
import { track } from '@/lib/analytics'
import { flyIntoDock, launchApp, makeIconsDraggable, openStagesFromIcons } from './appsMotion'
import './AppsDock.css'

interface AppsDockProps {
  apps: AppShowcaseItem[]
  label: string
}

type Launch = (appId: string, from: Element) => boolean

const LENS_RADIUS = 120
const LENS_GAIN = 0.4

// A Mac-style dock pinned to the bottom of the viewport while the stages scroll by (CSS sticky).
// It also owns the page's motion story: hero icons fly into it, stages open out of their icons,
// and a click launches an app by growing its icon into the stage. Without motion it is a plain jump list.
export default function AppsDock({ apps, label }: Readonly<AppsDockProps>) {
  const ref = useRef<HTMLElement>(null)
  const coverRef = useRef<HTMLDivElement>(null)
  const launch = useRef<Launch>(() => false)
  const [active, setActive] = useState<string | null>(null)

  // The running dot follows whichever stage crosses the middle of the viewport.
  useEffect(() => {
    const stages = apps
      .map((app) => document.getElementById(`app-${app.id}`))
      .filter((node): node is HTMLElement => node !== null)
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive((entry.target as HTMLElement).dataset['app'] ?? null)
        }
      },
      { rootMargin: '-45% 0px -45% 0px' }
    )
    for (const stage of stages) observer.observe(stage)
    return () => observer.disconnect()
  }, [apps])

  useEffect(() => {
    const dock = ref.current
    const cover = coverRef.current
    const page = dock?.closest<HTMLElement>('.apps-page')
    if (!dock || !cover || !page || !window.matchMedia(MOTION_OK).matches) return
    let cancelled = false
    let revert = () => {}

    // If GSAP fails to load, the page simply stays the finished still page with a plain jump-list dock.
    void loadGsap().then(({ gsap, ScrollTrigger }) => {
      if (cancelled) return
      const mm = gsap.matchMedia(page)
      let wasDragged = () => false

      // Only where the dock floats; on a short screen (AppsDock.css) it waits at the end of the page.
      mm.add(`${MOTION_OK} and (min-height: 32.01rem)`, () => flyIntoDock(gsap, page, dock))
      mm.add(MOTION_OK, () => {
        openStagesFromIcons(gsap, page)
        let running: gsap.core.Timeline | null = null
        launch.current = (appId, from) => {
          const stage = document.getElementById(`app-${appId}`)
          if (!stage || running?.isActive()) return false
          running = launchApp(gsap, ScrollTrigger, cover, stage, from)
          return true
        }
        // Hero icons launch on click or tap; the click that ends a mouse drag does not.
        const heroLinks = gsap.utils.toArray<HTMLAnchorElement>('.apps-hero-app', page)
        const onHeroClick = (event: Event) => {
          const link = event.currentTarget as HTMLAnchorElement
          event.preventDefault()
          if (wasDragged()) return
          const appId = link.dataset['app'] ?? ''
          if (launch.current(appId, link.querySelector('.apps-hero-icon') ?? link)) {
            const position = apps.findIndex((app) => app.id === appId) + 1
            track('apps_app_select', { app_id: appId, position, source: 'apps_hero' })
          }
        }
        for (const link of heroLinks) link.addEventListener('click', onHeroClick)
        // Fonts and dish images change heights after load; re-measure the flight and the stage shapes.
        let timer = 0
        const ro = new ResizeObserver(() => {
          window.clearTimeout(timer)
          timer = window.setTimeout(() => ScrollTrigger.refresh(), 200)
        })
        ro.observe(page)
        return () => {
          window.clearTimeout(timer)
          ro.disconnect()
          for (const link of heroLinks) link.removeEventListener('click', onHeroClick)
          running?.kill()
          gsap.set(cover, { autoAlpha: 0 })
          launch.current = () => false
        }
      })

      mm.add(`${MOTION_OK} and ${HOVER_OK}`, () => {
        let stopDrag = () => {}
        let stopped = false
        // Loaded here so phones, which cannot drag, never download the plugin.
        void import('gsap/Draggable').then(({ Draggable }) => {
          if (stopped) return
          gsap.registerPlugin(Draggable)
          const drag = makeIconsDraggable(gsap, Draggable, page)
          wasDragged = drag.wasDragged
          stopDrag = drag.kill
        })

        // The dock lens: icons near the pointer grow and lift, like the Mac dock.
        // quickTo takes one real property; 'scale' is an alias and does nothing, so drive both axes.
        const setters = gsap.utils.toArray<HTMLElement>('.apps-dock-lens', dock).map((lens) => ({
          lens,
          sx: gsap.quickTo(lens, 'scaleX', { duration: 0.35, ease: 'power3.out' }),
          sy: gsap.quickTo(lens, 'scaleY', { duration: 0.35, ease: 'power3.out' }),
          y: gsap.quickTo(lens, 'y', { duration: 0.35, ease: 'power3.out' }),
        }))
        const onMove = (event: PointerEvent) => {
          for (const { lens, sx, sy, y } of setters) {
            const box = lens.getBoundingClientRect()
            const distance = Math.abs(event.clientX - (box.left + box.width / 2))
            const lift = Math.max(0, 1 - distance / LENS_RADIUS) * LENS_GAIN
            sx(1 + lift)
            sy(1 + lift)
            y(-lift * 22)
          }
        }
        const onLeave = () => {
          for (const { sx, sy, y } of setters) {
            sx(1)
            sy(1)
            y(0)
          }
        }
        dock.addEventListener('pointermove', onMove)
        dock.addEventListener('pointerleave', onLeave)
        return () => {
          stopped = true
          stopDrag()
          wasDragged = () => false
          dock.removeEventListener('pointermove', onMove)
          dock.removeEventListener('pointerleave', onLeave)
        }
      })
      revert = () => mm.revert()
    })

    return () => {
      cancelled = true
      revert()
    }
  }, [apps])

  const onDockClick = (event: MouseEvent<HTMLAnchorElement>, app: AppShowcaseItem, position: number) => {
    // Keyboard activation (detail 0) keeps the plain anchor jump and its focus move.
    const icon = event.currentTarget.querySelector('.apps-dock-icon')
    if (event.detail > 0 && icon && launch.current(app.id, icon)) event.preventDefault()
    track('apps_app_select', { app_id: app.id, app_name: app.name, position, source: 'apps_dock' })
  }

  return (
    <>
      <nav ref={ref} className="apps-dock" aria-label={label}>
        <ul className="apps-dock-list">
          {apps.map((app, index) => (
            <li key={app.id}>
              <a
                href={`#app-${app.id}`}
                className="apps-dock-link"
                data-app={app.id}
                aria-current={active === app.id ? 'location' : undefined}
                onClick={(event) => onDockClick(event, app, index + 1)}
              >
                <span className="apps-dock-lens">
                  <span className="apps-stage-icon apps-dock-icon" aria-hidden="true" />
                </span>
                <span className="apps-dock-name">{app.name}</span>
                <span className="apps-dock-dot" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div ref={coverRef} className="apps-launch" aria-hidden="true" />
    </>
  )
}
