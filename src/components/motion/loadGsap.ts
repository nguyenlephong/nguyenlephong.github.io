// One lazy GSAP bundle for the CV page: core, ScrollTrigger and SplitText, registered once.
// Callers await it from an effect, so nothing here runs during SSR or ships in the initial JS.
type GsapBundle = {
  gsap: typeof import('gsap').gsap
  ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger
  SplitText: typeof import('gsap/SplitText').SplitText
}

let bundle: Promise<GsapBundle> | null = null

export function loadGsap(): Promise<GsapBundle> {
  bundle ??= Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('gsap/SplitText')]).then(
    ([{ gsap }, { ScrollTrigger }, { SplitText }]) => {
      gsap.registerPlugin(ScrollTrigger, SplitText)
      return { gsap, ScrollTrigger, SplitText }
    },
  )
  return bundle
}

/** Runs `cb` when the browser is idle, or after `timeout` ms at the latest. Returns a cancel function. */
export function whenIdle(cb: () => void, timeout = 1500): () => void {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
    cancelIdleCallback?: (id: number) => void
  }
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(cb, { timeout })
    return () => w.cancelIdleCallback?.(id)
  }
  const id = window.setTimeout(cb, 300)
  return () => window.clearTimeout(id)
}

export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
