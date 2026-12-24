'use client'
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type TouchEvent } from 'react'
import { useTranslations } from 'next-intl'
import { LuArrowUpRight, LuChevronLeft, LuChevronRight, LuX } from 'react-icons/lu'
import type { GalleryPhoto } from '@/content/gallery'
import { MOTION_OK } from '@/components/motion/loadGsap'
import { track } from '@/lib/analytics'
import { createMotion, loadFlip, settle, type LightboxMotion } from './lightboxMotion'

export interface LightboxItem {
  photo: GalleryPhoto
  caption: string
}

interface Props {
  items: LightboxItem[]
  startId: string
  /** Called once the lightbox is done (after the flight back), with the photo that was showing. */
  onClose: (photoId: string) => void
}

// The image the lightbox photo flies out of and back into: the polaroid it was opened from, else its grid cell.
const findCell = (id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-lightbox-origin="${id}"] .gallery-image`) ??
  document.querySelector<HTMLElement>(`[data-photo-id="${id}"] .gallery-image`)

// A native <dialog> opened with showModal() gives the focus trap, Esc and inert page for free.
export default function GalleryLightbox({ items, startId, onClose }: Readonly<Props>) {
  const t = useTranslations('Pages.gallery')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const motion = useRef<LightboxMotion | null>(null)
  const start = useRef(startId)
  const closing = useRef(false)
  const direction = useRef<1 | -1>(1)
  const shown = useRef<number | null>(null)
  const [index, setIndex] = useState(() => Math.max(0, items.findIndex((item) => item.photo.id === startId)))
  const { photo, caption } = items[index] as LightboxItem

  const parts = () => {
    const [scrim, img, close, bar] = [scrimRef, imgRef, closeRef, barRef].map((ref) => ref.current)
    return scrim && img && close && bar ? { scrim, img, chrome: [close, bar] } : null
  }

  // Open: lock the page, show the dialog, then fly the photo out of its cell (when motion is allowed).
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const root = document.documentElement
    const saved = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter }
    const animated = window.matchMedia(MOTION_OK).matches
    // Hides the dialog's content until the flight is ready, so the photo never shows at rest first.
    if (animated) dialog.dataset['fly'] = 'pending'
    // The gutter keeps the grid where it was, so the flight still lands on the cell.
    root.style.scrollbarGutter = 'stable'
    root.style.overflow = 'hidden'
    dialog.showModal()
    let cancelled = false
    let revert = () => {}

    if (animated) {
      loadFlip()
        .then(async ({ gsap, Flip }) => {
          if (cancelled) return
          const mm = gsap.matchMedia(dialog)
          revert = () => mm.revert()
          mm.add(MOTION_OK, (ctx) => {
            motion.current = createMotion(gsap, Flip, ctx)
            return () => {
              motion.current = null
            }
          })
          const img = imgRef.current
          if (img) await settle(img)
          const cell = findCell(start.current)
          const all = parts()
          if (!cancelled && cell && all) motion.current?.open(all, cell)
        })
        // The flight is decoration: if GSAP fails to load, the dialog still works as it stands.
        .catch(() => undefined)
        .finally(() => {
          delete dialog.dataset['fly']
        })
    }

    return () => {
      cancelled = true
      revert()
      root.style.overflow = saved.overflow
      root.style.scrollbarGutter = saved.gutter
      if (dialog.open) dialog.close()
    }
  }, [])

  // Prev/next: the new photo slides in. The first render (the open flight) is skipped.
  useEffect(() => {
    if (shown.current !== null && shown.current !== index && imgRef.current) {
      motion.current?.swap(imgRef.current, direction.current)
    }
    shown.current = index
  }, [index])

  const finish = () => {
    if (closing.current) return
    closing.current = true
    const id = photo.id
    const all = parts()
    const cell = findCell(id)
    if (!motion.current || !all || !cell) return onClose(id)
    // A photo reached with the arrows may sit off screen; bring its cell back so the flight has somewhere to land.
    const box = cell.getBoundingClientRect()
    if (box.bottom < 0 || box.top > window.innerHeight) cell.scrollIntoView({ block: 'center', behavior: 'instant' })
    motion.current.close(all, cell, () => onClose(id))
  }

  // Back closes the photo, not the page: opening adds a history entry, and every way out goes back over it.
  const onBack = useEffectEvent(finish)
  useEffect(() => {
    if (!window.history.state?.lightbox) window.history.pushState({ ...window.history.state, lightbox: true }, '')
    const listener = () => onBack()
    window.addEventListener('popstate', listener)
    return () => window.removeEventListener('popstate', listener)
  }, [])
  const close = () => {
    if (window.history.state?.lightbox) window.history.back()
    else finish()
  }

  const go = (step: 1 | -1, via: 'button' | 'key' | 'swipe') => {
    if (closing.current || items.length < 2) return
    const next = (index + step + items.length) % items.length
    direction.current = step
    setIndex(next)
    track('gallery_lightbox_nav', {
      direction: step > 0 ? 'next' : 'prev',
      item_id: (items[next] as LightboxItem).photo.id,
      via,
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'ArrowLeft') go(-1, 'key')
    else if (event.key === 'ArrowRight') go(1, 'key')
    else return
    event.preventDefault()
  }

  // One finger, mostly sideways, and not while the photo is pinched larger: then a drag moves around it.
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = ({ touches }: TouchEvent<HTMLDialogElement>) => {
    const finger = touches[0]
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
    touch.current = finger && touches.length === 1 && !zoomed ? { x: finger.clientX, y: finger.clientY } : null
  }
  const onTouchEnd = ({ changedTouches }: TouchEvent<HTMLDialogElement>) => {
    const from = touch.current
    const finger = changedTouches[0]
    touch.current = null
    if (!from || !finger) return
    const x = finger.clientX - from.x
    if (Math.abs(x) > 48 && Math.abs(x) > 2 * Math.abs(finger.clientY - from.y)) go(x < 0 ? 1 : -1, 'swipe')
  }

  // Anything that is not the photo, the bar or the close button counts as the backdrop.
  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (!(event.target as Element).closest('.gallery-lb-img, .gallery-lb-bar, .gallery-lb-close')) close()
  }

  const solo = items.length < 2
  return (
    <dialog
      ref={dialogRef}
      className="gallery-lb"
      aria-labelledby="gallery-lb-caption"
      onCancel={(event) => {
        // Esc: run the flight back instead of snapping shut.
        event.preventDefault()
        close()
      }}
      onClick={onBackdropClick}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div ref={scrimRef} className="gallery-lb-scrim" aria-hidden="true" />
      <button ref={closeRef} type="button" className="gallery-lb-close" aria-label={t('lightboxClose')} onClick={close}>
        <LuX size={22} aria-hidden="true" />
      </button>
      <div className="gallery-lb-stage" style={{ '--ar': photo.width / photo.height } as CSSProperties}>
        {/* Keyed so each photo is a fresh element for the slide-in and the flight back. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={photo.id}
          ref={imgRef}
          src={photo.src}
          srcSet={photo.srcSet}
          sizes="min(100vw - 2rem, 1400px)"
          // The small copy the grid already loaded fills the frame until the large one arrives.
          style={photo.srcSet ? { backgroundImage: `url("${photo.srcSet.split(' ')[0]}")` } : undefined}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          className="gallery-lb-img"
          data-fit={photo.fit}
          decoding="async"
        />
        <div ref={barRef} className={solo ? 'gallery-lb-bar gallery-lb-bar--solo' : 'gallery-lb-bar'}>
          {solo ? null : (
            <button type="button" className="gallery-lb-nav" aria-label={t('lightboxPrev')} onClick={() => go(-1, 'button')}>
              <LuChevronLeft size={22} aria-hidden="true" />
            </button>
          )}
          <div className="gallery-lb-text" aria-live="polite">
            <p id="gallery-lb-caption" className="gallery-lb-caption">
              {caption}
            </p>
            <a href={photo.src} target="_blank" rel="noopener" className="gallery-lb-original">
              {t('original')}
              <LuArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
          {solo ? null : (
            <button type="button" className="gallery-lb-nav" aria-label={t('lightboxNext')} onClick={() => go(1, 'button')}>
              <LuChevronRight size={22} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
