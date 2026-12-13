// The /notes garden bed, in plain functions the motion island calls once GSAP is loaded.
// Every function only runs under MOTION_OK; the server HTML already shows every plant fully grown.
type Gsap = typeof import('gsap').gsap
type ScrollTriggerType = typeof import('gsap/ScrollTrigger').ScrollTrigger
type Bend = ReturnType<Gsap['quickTo']>

export const BED = '[data-notes-bed]'
export const HOVER_OK = '(hover: hover) and (pointer: fine)'
// The bed has two drawings: a wide one and a thinned one for phones. Keep these in step with notes.css.
export const BED_WIDE = '(min-width: 640px)'
export const BED_NARROW = '(max-width: 639px)'

const MAX_BEND = 24 // degrees a plant right beside the pointer leans away
const REACH = 90 // viewBox units over which that push fades out
const MAX_LEAN = 9 // degrees the whole bed leans with a fast sideways pointer
const ALREADY_IN_VIEW = 0.12 // scroll progress at load above which the garden grows on a timer instead

interface Planted {
  el: SVGGElement
  x: number
  y: number
  h: number
}

/** Every plant of one drawing, each one set to turn and scale around its own base. */
function plantsOf(gsap: Gsap, svg: SVGElement): Planted[] {
  const plants = Array.from(svg.querySelectorAll<SVGGElement>('.nb-g'), (el) => ({
    el,
    x: Number(el.dataset['x']),
    y: Number(el.dataset['y']),
    h: Number(el.dataset['h']),
  }))
  gsap.set(
    plants.map((p) => p.el),
    { svgOrigin: (i: number) => `${plants[i]?.x} ${plants[i]?.y}` },
  )
  return plants
}

/**
 * The plants grow up from the soil, left to right, as the reader scrolls the bed into view.
 * Progress only ever moves forward: scrolling back up leaves the garden grown.
 */
export function growBed(gsap: Gsap, ScrollTrigger: ScrollTriggerType, svg: SVGElement): void {
  let armed = false
  let reached = 0
  const state = { p: 0 }
  const trigger = ScrollTrigger.create({
    trigger: svg,
    start: 'top 92%',
    end: 'top 38%',
    onUpdate: (self) => {
      if (!armed || self.progress <= reached) return
      reached = self.progress
      follow(reached)
      if (reached >= 1) self.kill()
    },
  })
  // Reloaded below the bed: it is already behind the reader, leave it grown.
  if (trigger.progress >= 1) {
    trigger.kill()
    return
  }

  const plants = plantsOf(gsap, svg).sort((a, b) => a.x - b.x)
  const els = plants.map((p) => p.el)
  gsap.set(els, { scaleY: 0 })
  const tl = gsap
    .timeline({ paused: true })
    .to(els, { scaleY: 1, duration: 1, ease: 'back.out(1.6)', stagger: { amount: 1.6 } })
  // A short lag behind the scroll makes the growth glide instead of tracking every wheel tick.
  const follow = gsap.quickTo(state, 'p', {
    duration: 0.7,
    ease: 'power2.out',
    onUpdate: () => {
      tl.progress(state.p)
    },
  })

  if (trigger.progress > ALREADY_IN_VIEW) {
    // The bed is already on screen at load, so there is no scroll left to drive it.
    trigger.kill()
    gsap.to(tl, { progress: 1, duration: 2.4, ease: 'power1.inOut' })
    return
  }
  reached = trigger.progress
  armed = true
}

const clamp = (n: number, limit: number): number => Math.max(-limit, Math.min(limit, n))

/**
 * Wind: the pointer bends the plants near it away from it, and a fast sideways sweep leans the whole bed.
 * When the pointer leaves everything springs back. Work happens only on pointer events, never on a loop.
 */
export function blowInWind(gsap: Gsap, svg: SVGSVGElement, stage: HTMLElement): () => void {
  const plants = plantsOf(gsap, svg)
  const els = plants.map((p) => p.el)
  const box = svg.viewBox.baseVal
  const applied = plants.map(() => 0)
  let bends: Bend[] | null = null
  let spring: gsap.core.Tween | null = null
  let frame = 0
  let settle = 0
  let x = 0
  let y = 0
  let lastX = 0
  let lastT = 0
  let speed = 0 // px per ms, smoothed

  const getBends = (): Bend[] => {
    spring?.kill()
    spring = null
    bends ??= els.map((el) => gsap.quickTo(el, 'rotation', { duration: 0.55, ease: 'power3.out' }))
    return bends
  }

  const apply = () => {
    frame = 0
    const rect = svg.getBoundingClientRect() // the one measurement per frame
    if (rect.width === 0) return
    const k = box.width / rect.width
    const px = (x - rect.left) * k
    const py = (y - rect.top) * k
    const lean = clamp(speed * 7, MAX_LEAN)
    const set = getBends()
    plants.forEach((p, i) => {
      const dx = p.x - px
      const dy = p.y - p.h * 0.5 - py
      const near = Math.exp(-(dx * dx + dy * dy * 0.5) / (2 * REACH * REACH))
      const deg = clamp(Math.tanh(dx / 30) * MAX_BEND * near + lean * (0.35 + p.h / 160), MAX_BEND * 1.4)
      if (Math.abs(deg - (applied[i] ?? 0)) < 0.2) return
      applied[i] = deg
      set[i]?.(deg)
    })
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    if (lastT > 0) {
      const dt = Math.max(8, event.timeStamp - lastT)
      speed = speed * 0.5 + ((event.clientX - lastX) / dt) * 0.5
    }
    lastX = event.clientX
    lastT = event.timeStamp
    x = event.clientX
    y = event.clientY
    if (!frame) frame = requestAnimationFrame(apply)
    // No more moves: let the sideways lean go, the push from nearby plants stays.
    window.clearTimeout(settle)
    settle = window.setTimeout(() => {
      speed = 0
      if (!frame) frame = requestAnimationFrame(apply)
    }, 90)
  }

  const onLeave = () => {
    cancelAnimationFrame(frame)
    window.clearTimeout(settle)
    frame = 0
    speed = 0
    lastT = 0
    bends?.forEach((set) => set.tween.kill())
    bends = null
    applied.fill(0)
    // 'auto' keeps the grow tweens (scaleY) alive and only replaces the rotation ones.
    spring = gsap.to(els, {
      rotation: 0,
      duration: 1.6,
      ease: 'elastic.out(1, 0.3)',
      stagger: { amount: 0.3, from: 'center' },
      overwrite: 'auto',
    })
  }

  stage.addEventListener('pointermove', onMove)
  stage.addEventListener('pointerleave', onLeave)
  return () => {
    stage.removeEventListener('pointermove', onMove)
    stage.removeEventListener('pointerleave', onLeave)
    cancelAnimationFrame(frame)
    window.clearTimeout(settle)
    bends?.forEach((set) => set.tween.kill())
    spring?.kill()
    gsap.set(els, { rotation: 0 })
  }
}
