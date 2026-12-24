// Lazy GSAP core plus ScrollTrigger, registered once. Other plugins are loaded by the one component that needs them.
// Callers await it from an effect, so nothing here runs during SSR or ships in the initial JS.
type GsapBundle = {
  gsap: typeof import('gsap').gsap
  ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger
}

let bundle: Promise<GsapBundle> | null = null

export function loadGsap(): Promise<GsapBundle> {
  bundle ??= Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
    gsap.registerPlugin(ScrollTrigger)
    return { gsap, ScrollTrigger }
  })
  return bundle
}

/**
 * Runs `cb` when the browser is idle, or after `timeout` ms at the latest. Returns a cancel function.
 * `fallbackDelay` is for browsers without requestIdleCallback (Safari).
 */
export function whenIdle(cb: () => void, timeout = 1500, fallbackDelay = 300): () => void {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
    cancelIdleCallback?: (id: number) => void
  }
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(cb, { timeout })
    return () => w.cancelIdleCallback?.(id)
  }
  const id = window.setTimeout(cb, fallbackDelay)
  return () => window.clearTimeout(id)
}

export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
export const HOVER_OK = '(hover: hover) and (pointer: fine)'
