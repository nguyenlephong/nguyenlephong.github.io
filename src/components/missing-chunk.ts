import { useEffect } from 'react'

function MissingChunk({ onClose }: { onClose?: () => void }) {
  // Every render, so a dialog that stays mounted closes again on the next try.
  useEffect(() => onClose?.())
  return null
}

/**
 * For `dynamic(() => import(…).catch(missingChunk))`. An extra can fail to load: the reader is offline, or
 * a new deploy removed the file. Without this, React replaces the whole page with an error screen.
 * Typed `never` so `dynamic` keeps the props of the real component.
 */
export const missingChunk = () => ({ default: MissingChunk }) as never
