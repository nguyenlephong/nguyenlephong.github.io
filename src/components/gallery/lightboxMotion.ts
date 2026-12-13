// The /gallery lightbox flight: a photo flies from its grid cell to the centred view and back with GSAP Flip.
// The dialog is already in its finished state; these functions only add the flight, under MOTION_OK.
import { loadGsap } from '@/components/motion/loadGsap'

type Gsap = typeof import('gsap').gsap
type FlipPlugin = typeof import('gsap/Flip').Flip

export interface LightboxParts {
  scrim: HTMLElement
  img: HTMLElement
  /** The close button and caption bar, which fade in after the photo lands and out before it leaves. */
  chrome: HTMLElement[]
}

export interface LightboxMotion {
  open: (parts: LightboxParts, cell: HTMLElement) => void
  close: (parts: LightboxParts, cell: HTMLElement, onDone: () => void) => void
  swap: (img: HTMLElement, direction: 1 | -1) => void
}

const FLIGHT = { duration: 0.6, ease: 'power3.inOut' }

/** Flip rides on the same lazy GSAP bundle as the CV page. */
export async function loadFlip(): Promise<{ gsap: Gsap; Flip: FlipPlugin }> {
  const [{ gsap }, { Flip }] = await Promise.all([loadGsap(), import('gsap/Flip')])
  gsap.registerPlugin(Flip)
  return { gsap, Flip }
}

// Flip.fit animates width/height (not scale), so object-fit crops the photo the way the grid does
// and nothing stretches in flight. runBackwards flies from the cell to the photo's resting place.
function flight(Flip: FlipPlugin, img: HTMLElement, cell: HTMLElement, toView: boolean): gsap.core.Tween {
  img.style.objectFit = getComputedStyle(cell).objectFit
  return Flip.fit(img, cell, {
    ...FLIGHT,
    runBackwards: toView,
    onComplete: () => img.style.removeProperty('object-fit'),
  }) as gsap.core.Tween
}

// The cell hides while its photo is in the air, so it does not show twice.
function hideCellDuring(tl: gsap.core.Timeline, cell: HTMLElement): void {
  tl.set(cell, { visibility: 'hidden' }, 0)
  tl.set(cell, { clearProps: 'visibility' })
}

/** Every animation made through `ctx.add` is recorded, so reverting the matchMedia context cleans up a flight in progress. */
export function createMotion(gsap: Gsap, Flip: FlipPlugin, ctx: gsap.Context): LightboxMotion {
  return {
    open: (parts, cell) =>
      ctx.add(() => {
        const tl = gsap.timeline()
        hideCellDuring(tl, cell)
        tl.fromTo(parts.scrim, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power1.out' }, 0)
        tl.add(flight(Flip, parts.img, cell, true), 0)
        tl.fromTo(
          parts.chrome,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', stagger: 0.06, clearProps: 'opacity,transform' },
          0.3,
        )
      }),
    close: (parts, cell, onDone) =>
      ctx.add(() => {
        const tl = gsap.timeline({ onComplete: onDone })
        hideCellDuring(tl, cell)
        tl.to(parts.chrome, { opacity: 0, duration: 0.2 }, 0)
        tl.add(flight(Flip, parts.img, cell, false), 0)
        tl.to(parts.scrim, { opacity: 0, duration: 0.35, ease: 'power1.in' }, 0.25)
      }),
    swap: (img, direction) =>
      ctx.add(() => {
        gsap.fromTo(
          img,
          { opacity: 0, x: direction * 32 },
          { opacity: 1, x: 0, duration: 0.35, ease: 'power2.out', clearProps: 'opacity,transform' },
        )
      }),
  }
}

/** The photo is decoded before it flies, so it never lands as an empty box. Capped, so a slow network cannot stall the open. */
export function settle(img: HTMLImageElement, cap = 600): Promise<void> {
  const decoded = img.decode().catch(() => undefined)
  return Promise.race([decoded, new Promise<void>((resolve) => window.setTimeout(resolve, cap))])
}
