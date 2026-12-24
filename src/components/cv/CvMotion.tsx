'use client'
import { useEffect } from 'react'
import { loadGsap, MOTION_OK, whenIdle } from '@/components/motion/loadGsap'

// The homepage's GSAP moments, in one client island that renders nothing:
// section titles rise line by line, and the bold facts in Experience and the case files
// get a marker sweep, the first time each scrolls into view.
// GSAP loads only after the browser is idle and only touches elements still below the fold,
// so the server HTML, LCP and the reduced-motion page all keep the final, complete state.
const TITLES = '.cv-section-title'
// Exception to "transform and opacity only": the marker wraps across lines with
// box-decoration-break, which a transform cannot follow. The elements are a few words each.
const MARKS = '.xp-list b, .case-outcome b'
const MARK_FROM = '0% 0.55em'
const MARK_TO = '100% 0.55em'

export default function CvMotion() {
  useEffect(() => {
    // Skip the download entirely for readers who asked for less motion.
    if (!window.matchMedia(MOTION_OK).matches) return
    const main = document.querySelector('main')
    if (!main) return
    let revert = () => {}
    let cancelled = false

    const cancelIdle = whenIdle(async () => {
      const [{ gsap, ScrollTrigger }, { SplitText }] = await Promise.all([loadGsap(), import('gsap/SplitText')])
      gsap.registerPlugin(SplitText)
      await document.fonts?.ready
      if (cancelled) return
      const belowFold = (el: HTMLElement) => el.getBoundingClientRect().top > window.innerHeight
      // Cut into words, a title that only just fits can wrap once more. It would shrink again after the
      // animation and pull the page up under a reader who jumped to a section below, so it stays still.
      const keepsHeight = (title: HTMLElement) => {
        const height = title.offsetHeight
        const probe = SplitText.create(title, { type: 'lines' })
        const same = title.offsetHeight === height
        probe.revert()
        return same
      }
      // matchMedia reverts everything if the reader turns on reduced motion mid-visit.
      const mm = gsap.matchMedia(main)
      mm.add(MOTION_OK, () => {
        for (const title of gsap.utils.toArray<HTMLElement>(TITLES, main).filter(belowFold).filter(keepsHeight)) {
          SplitText.create(title, {
            type: 'lines',
            mask: 'lines',
            linesClass: 'cv-line', // print shows these even when they have not risen yet
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 105,
                duration: 0.9,
                ease: 'expo.out',
                stagger: 0.09,
                scrollTrigger: { trigger: title, start: 'top 88%', once: true },
                // Back to the plain server markup once the lines are in place.
                onComplete: () => self.revert(),
              }),
          })
        }

        // Closed <details> rows measure at 0 and are skipped, so hidden contributions keep their marker.
        const marks = gsap.utils.toArray<HTMLElement>(MARKS, main).filter(belowFold)
        gsap.set(marks, { backgroundSize: MARK_FROM })
        ScrollTrigger.batch(marks, {
          start: 'top 85%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, { backgroundSize: MARK_TO, duration: 0.7, ease: 'expo.out', stagger: 0.12 }),
        })
        // A print taken before a marker scrolled in would otherwise keep the inline 0% width.
        const showAll = () => gsap.set(marks, { backgroundSize: MARK_TO })
        window.addEventListener('beforeprint', showAll)
        return () => window.removeEventListener('beforeprint', showAll)
      })

      // Opening a <details>, the map's compact switch or the career graph re-measuring moves
      // everything below; recompute trigger positions so nothing fires off-screen.
      let timer = 0
      const ro = new ResizeObserver(() => {
        window.clearTimeout(timer)
        timer = window.setTimeout(() => ScrollTrigger.refresh(), 200)
      })
      ro.observe(main)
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
    }
  }, [])

  return null
}
