'use client'

import { useEffect, useRef } from 'react'
import { whenIdle } from '@/components/motion/loadGsap'
import type { FlowScene } from './flow-state'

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

/** Grains on the lines of the map, or behind the lists. Decoration: its code is fetched once the page is idle and it is on screen. */
export default function PathsFlow({ scene, articles }: { scene: FlowScene; articles?: number }) {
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
          ({ mountFlow, mountRiver }) => {
            if (!gone) undo = (scene === 'map' ? mountFlow : mountRiver)(canvas)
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
  }, [scene])

  return <canvas ref={ref} className={`paths__flow paths__flow--${scene}`} data-articles={articles} aria-hidden="true" />
}
