'use client'
import { useEffect } from 'react'
import { loadGsap, MOTION_OK, whenIdle } from '@/components/motion/loadGsap'
import { bindBedInteractions } from './gardenInteract'
import { BED, BED_NARROW, BED_WIDE, blowInWind, growBed, HOVER_OK } from './notesGarden'

// The /notes garden bed comes alive. A client island that renders nothing.
// The tooltip and click tracking start at once and need no motion. GSAP loads when the browser is idle:
// the plants grow with scroll (one way), and on a mouse the pointer bends them like wind.
// The server HTML and the reduced-motion page keep the fully grown, still garden.
export default function NotesGardenMotion() {
  useEffect(() => {
    const bed = document.querySelector<HTMLElement>(BED)
    if (!bed) return
    const unbind = bindBedInteractions(bed, window.matchMedia(HOVER_OK).matches)
    if (!window.matchMedia(MOTION_OK).matches) return unbind
    const stage = bed.querySelector<HTMLElement>('.notes-bed__stage')
    const wide = bed.querySelector<SVGSVGElement>('svg[data-bed="wide"]')
    const narrow = bed.querySelector<SVGSVGElement>('svg[data-bed="narrow"]')
    let cancelled = false
    let revert = () => {}

    const cancelIdle = whenIdle(async () => {
      const { gsap, ScrollTrigger } = await loadGsap()
      if (cancelled) return
      // matchMedia reverts everything if the reader turns on reduced motion or the window crosses a breakpoint.
      const mm = gsap.matchMedia(bed)
      mm.add(`${MOTION_OK} and ${BED_WIDE}`, () => {
        if (wide) growBed(gsap, ScrollTrigger, wide)
      })
      mm.add(`${MOTION_OK} and ${BED_NARROW}`, () => {
        if (narrow) growBed(gsap, ScrollTrigger, narrow)
      })
      mm.add(`${MOTION_OK} and ${BED_WIDE} and ${HOVER_OK}`, () => {
        return wide && stage ? blowInWind(gsap, wide, stage) : undefined
      })

      // Fonts above the bed re-flow the page; recompute trigger positions so nothing fires off-screen.
      let timer = 0
      const ro = new ResizeObserver(() => {
        window.clearTimeout(timer)
        timer = window.setTimeout(() => ScrollTrigger.refresh(), 200)
      })
      ro.observe(bed.closest('main') ?? document.body)
      revert = () => {
        window.clearTimeout(timer)
        ro.disconnect()
        mm.revert()
      }
    })

    return () => {
      cancelled = true
      cancelIdle()
      revert()
      unbind()
    }
  }, [])

  return null
}
