'use client'

import { useEffect, useRef } from 'react'
import { whenIdle } from '@/components/motion/loadGsap'

/** A reader who saves data, a device short on cores, or a browser that cannot draw off the main thread: the map alone. */
function canFlow(): boolean {
  const { connection, hardwareConcurrency = 4 } = navigator as Navigator & { connection?: { saveData?: boolean } }
  return (
    !connection?.saveData &&
    hardwareConcurrency >= 4 &&
    typeof Worker === 'function' &&
    typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function'
  )
}

/** Grains running along the lines of the map. Decoration: its code is fetched once the page is idle and the map is near. */
export default function PathsFlow() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !canFlow()) return
    let gone = false
    let undo: () => void = () => undefined
    const view = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      view.disconnect()
      undo = whenIdle(() => {
        import('./mount-flow').then(
          ({ mountFlow }) => {
            if (!gone) undo = mountFlow(canvas)
          },
          () => undefined, // offline: the map does without
        )
      }, 1500)
    })
    view.observe(canvas)
    return () => {
      gone = true
      view.disconnect()
      undo()
    }
  }, [])

  return <canvas ref={ref} className="paths__flow" aria-hidden="true" />
}
