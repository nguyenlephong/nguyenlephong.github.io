'use client'

import { useCallback, useRef, type ReactNode } from 'react'
import { LuCheck } from 'react-icons/lu'
import { useDismissibleMenu } from '@/components/reading/useDismissibleMenu'

interface ReaderMenuProps<T extends string> {
  icon: ReactNode
  title: string
  options: readonly T[]
  current: T
  /** Plain name of the current option, read out with the button. */
  currentName: string
  onPick: (id: T) => void
  children: (id: T) => ReactNode
}

/** One icon button in the reader sheet that opens a list with a single choice. */
export default function ReaderMenu<T extends string>({
  icon,
  title,
  options,
  current,
  currentName,
  onPick,
  children,
}: ReaderMenuProps<T>) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const focusTrigger = useCallback(() => triggerRef.current?.focus(), [])
  const { ref, open, setOpen } = useDismissibleMenu(focusTrigger)

  return (
    <div ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        className="reader-menu__trigger"
        aria-label={`${title}: ${currentName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {icon}
      </button>

      {open && (
        <div role="menu" className="reader-menu__menu">
          <p className="reader-menu__title">{title}</p>
          <ul className="reader-menu__list">
            {options.map((id) => {
              const active = id === current
              return (
                <li key={id}>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    className={`reader-menu__option${active ? ' is-active' : ''}`}
                    onClick={() => {
                      onPick(id)
                      setOpen(false)
                      focusTrigger()
                    }}
                  >
                    {children(id)}
                    {active && <LuCheck size={14} aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
