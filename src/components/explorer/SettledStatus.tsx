import type { CSSProperties } from 'react'
import { useDebouncedValue } from './useDebouncedValue'

const HIDDEN: CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }

/** Says a result count to screen readers once typing pauses, not after every key. The visible text is aria-hidden. */
export default function SettledStatus({ text }: Readonly<{ text: string }>) {
  return (
    <span role="status" style={HIDDEN}>
      {useDebouncedValue(text, 700)}
    </span>
  )
}
