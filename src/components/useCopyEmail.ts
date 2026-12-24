import { useEffect, useRef, useState } from 'react'
import { track } from '@/lib/analytics'

type CopyState = 'idle' | 'copied' | 'failed'

// Failed stays longer so the manual-copy instruction can be read.
const RESET_MS = { copied: 2000, failed: 4000 } as const

// Clipboard can be missing (http, old WebView) or denied; then select the address so it can be copied by hand.
function selectText(node: Node | null) {
  const selection = window.getSelection()
  if (!node || !selection) return
  const range = document.createRange()
  range.selectNodeContents(node)
  selection.removeAllRanges()
  selection.addRange(range)
}

/** `address` returns the visible address, selected when the clipboard is not available. */
export function useCopyEmail(email: string, source: string, address: () => Node | null) {
  const [state, setState] = useState<CopyState>('idle')
  const resetTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(resetTimer.current), [])

  const copy = async () => {
    let next: keyof typeof RESET_MS = 'copied'
    try {
      await navigator.clipboard.writeText(email)
    } catch {
      next = 'failed'
      selectText(address())
    }
    // Cleared after the await so overlapping clicks never leave an orphan timer; the last click wins.
    window.clearTimeout(resetTimer.current)
    resetTimer.current = window.setTimeout(() => setState('idle'), RESET_MS[next])
    setState(next)
    track('cv_email_copy', { source, result: next })
  }

  return [state, copy] as const
}
