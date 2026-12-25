'use client'

import { useEffect, useRef } from 'react'
import { whenIdle } from '@/components/motion/loadGsap'
import { connectField } from './field-link'
import type { FieldMessage, FieldMode, FieldRequest } from './field-state'

/** Hands the canvas to its worker, then only reports what the page alone can see: size, theme, motion, pointer. */
function mountField(canvas: HTMLCanvasElement): () => void {
  if (typeof Worker === 'undefined' || typeof canvas.transferControlToOffscreen !== 'function') return () => undefined
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const night = window.matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  const isDark = () => (root.dataset['theme'] ? root.dataset['theme'] === 'dark' : night.matches)

  const worker = new Worker(new URL('./field.worker', import.meta.url), { name: 'guess-field' })
  const post = (message: FieldMessage) => worker.postMessage(message)
  worker.addEventListener('message', ({ data }: MessageEvent<{ mode: FieldMode }>) => {
    canvas.dataset['renderer'] = data.mode
  })
  const offscreen = canvas.transferControlToOffscreen()
  worker.postMessage(
    { type: 'init', canvas: offscreen, dark: isDark(), still: motion.matches } satisfies FieldRequest,
    [offscreen],
  )
  const disconnect = connectField(post)

  const stop = new AbortController()
  const { signal } = stop
  const watchSize = new ResizeObserver(([entry]) => {
    const { width, height } = entry!.contentRect
    post({ type: 'resize', width, height, dpr: Math.min(window.devicePixelRatio || 1, width < 720 ? 2 : 1.5) })
  })
  watchSize.observe(canvas)
  const onTheme = () => post({ type: 'theme', dark: isDark() })
  const watchTheme = new MutationObserver(onTheme)
  watchTheme.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  night.addEventListener('change', onTheme, { signal })
  motion.addEventListener('change', () => post({ type: 'still', still: motion.matches }), { signal })
  document.addEventListener('visibilitychange', () => post({ type: 'active', active: !document.hidden }), { signal })
  // The canvas fills the window, so the pointer needs no layout read.
  window.addEventListener(
    'pointermove',
    ({ clientX, clientY }) =>
      post({ type: 'pointer', x: (clientX / window.innerWidth) * 2 - 1, y: 1 - (clientY / window.innerHeight) * 2 }),
    { signal, passive: true },
  )

  return () => {
    stop.abort()
    watchSize.disconnect()
    watchTheme.disconnect()
    disconnect()
    worker.terminate() // and the GPU device with it
  }
}

/** The moving ground behind the quiz. Decoration: it starts when the page is idle and says nothing to a screen reader. */
export default function GuessField() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (saving || !ref.current) return
    const canvas = ref.current
    let unmount: (() => void) | undefined
    const cancel = whenIdle(() => {
      unmount = mountField(canvas)
    }, 900, 200)
    return () => {
      cancel()
      unmount?.()
    }
  }, [])

  return <canvas ref={ref} className="guess__field" aria-hidden="true" />
}
