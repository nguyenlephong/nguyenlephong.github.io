'use client'
import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import type { GalleryPhoto } from '@/content/gallery'
import { HOVER_OK, MOTION_OK } from '@/components/motion/loadGsap'

type Gsap = typeof import('gsap').gsap

type Props = {
  photos: GalleryPhoto[]
  onOpen: (photoId: string) => void
}

// Hand-placed slots (share of the free width 0..1, top %, rotation deg), so the pile reads as tossed, not gridded.
// The share is of the width left after one polaroid, so the outer ones stay inside the content edges.
const SLOTS = [
  [0.02, 16, -7],
  [0.18, 4, 5],
  [0.34, 22, -3],
  [0.5, 6, 8],
  [0.66, 20, -6],
  [0.82, 3, 4],
  [0.97, 18, -9],
] as const

/** Lets a mouse drag and throw the polaroids. The plugins load here, so phones, which cannot drag, never download them. */
function enableDrag(gsap: Gsap, table: HTMLElement, dragged: RefObject<boolean>): () => void {
  let stop = () => {}
  let stopped = false
  // One Draggable per polaroid, so each callback closes over its own element instead of using `this`.
  const options = (item: HTMLElement): Draggable.Vars => ({
    type: 'x,y',
    bounds: table,
    inertia: true,
    edgeResistance: 0.75,
    onPress: () => {
      gsap.to(item, { scale: 1.06, boxShadow: '0 30px 60px -18px rgb(0 0 0 / 0.55)', duration: 0.2 })
    },
    onDragStart: () => {
      dragged.current = true
    },
    onRelease: () => {
      gsap.to(item, { scale: 1, boxShadow: '0 14px 30px -14px rgb(0 0 0 / 0.5)', duration: 0.35 })
      // The click that ends a drag must not open the lightbox.
      window.setTimeout(() => {
        dragged.current = false
      }, 0)
    },
  })
  void Promise.all([import('gsap/Draggable'), import('gsap/InertiaPlugin')]).then(([{ Draggable }, { InertiaPlugin }]) => {
    if (stopped) return
    gsap.registerPlugin(Draggable, InertiaPlugin)
    const items = gsap.utils.toArray<HTMLElement>('.gallery-polaroid', table)
    const drags = items.flatMap((item) => Draggable.create(item, options(item)))
    stop = () => {
      // Trackers first: GSAP 3.15 Draggable.kill() drops x before y, which leaves the last polaroid, and with it
      // the whole page the reader has left, in a list it reads on every frame.
      items.forEach((item) => InertiaPlugin.getByTarget(item)?.kill())
      drags.forEach((d) => d.kill())
    }
  })
  return () => {
    stopped = true
    stop()
  }
}

/**
 * A table of polaroids above the proof wall: tossed in once on load, draggable and throwable with a mouse,
 * and a click opens the same lightbox as the grid, flying out of the polaroid. Decorative: the grid below
 * carries every photo for keyboards and screen readers.
 */
export default function GalleryTable({ photos, onOpen }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const dragged = useRef(false)

  useEffect(() => {
    const table = ref.current
    if (!table || !window.matchMedia(MOTION_OK).matches) return
    let cancelled = false
    let revert = () => {}
    // If GSAP fails to load, the pile just stays where the CSS put it; clicks still open the lightbox.
    void import('gsap').then(({ gsap }) => {
      if (cancelled) return
      const mm = gsap.matchMedia(table)
      mm.add(MOTION_OK, () => {
        // Tossed from above the viewport, spinning, landing with a small bounce, one after another.
        gsap.from('.gallery-polaroid', {
          y: () => -window.innerHeight * 0.9,
          x: (i: number) => (i % 2 ? 1 : -1) * (60 + i * 14),
          rotation: (i: number) => (i % 2 ? 1 : -1) * 70,
          opacity: 0,
          duration: 1.1,
          ease: 'back.out(1.3)',
          stagger: 0.09,
          delay: 0.25,
        })
      })
      mm.add(`${MOTION_OK} and ${HOVER_OK}`, () => enableDrag(gsap, table, dragged))
      revert = () => mm.revert()
    })
    return () => {
      cancelled = true
      revert()
    }
  }, [])

  const open = (id: string, el: HTMLElement): void => {
    if (dragged.current) return
    // The lightbox flies out of (and back into) the element marked as the origin for this photo.
    for (const node of document.querySelectorAll('[data-lightbox-origin]')) node.removeAttribute('data-lightbox-origin')
    el.setAttribute('data-lightbox-origin', id)
    onOpen(id)
  }

  return (
    <div ref={ref} className="gallery-table" aria-hidden="true">
      {photos.slice(0, SLOTS.length).map((photo, i) => {
        const [left, top, rotate] = SLOTS[i] ?? SLOTS[0]
        return (
          <button
            key={photo.id}
            type="button"
            tabIndex={-1}
            className="gallery-polaroid"
            style={{ '--slot': left, top: `${top}%`, rotate: `${rotate}deg`, zIndex: i + 1 } as CSSProperties}
            onClick={(event) => open(photo.id, event.currentTarget)}
          >
            <span className="gallery-polaroid-frame">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.src}
                srcSet={photo.srcSet}
                sizes="220px"
                alt=""
                width={photo.width}
                height={photo.height}
                className="gallery-image"
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </span>
          </button>
        )
      })}
    </div>
  )
}
