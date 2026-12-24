'use client'

import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'

/** Open state of a small menu that closes on Escape or a click outside `ref`. */
export function useDismissibleMenu(onEscape?: () => void): {
  ref: RefObject<HTMLDivElement | null>
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
} {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      onEscape?.()
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open, onEscape])

  return { ref, open, setOpen }
}
