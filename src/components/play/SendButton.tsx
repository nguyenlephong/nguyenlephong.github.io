'use client'

import { useState } from 'react'
import { track } from '@/lib/analytics'
import { shareText, type ShareResult } from '@/lib/share-text'

interface SendButtonProps {
  /** The figure sent, or `quiz`. */
  what: string
  /** Built on click: it needs the page's address. */
  message: () => string
  words: { send: string; sent: string; sendFailed: string }
  /** Where sending is the main thing to do next. */
  main?: boolean
}

/** Share sheet on touch screens, clipboard elsewhere. */
export default function SendButton({ what, message, words, main }: Readonly<SendButtonProps>) {
  const [result, setResult] = useState<ShareResult>()

  const send = async () => {
    const outcome = await shareText(message(), window.matchMedia('(pointer: coarse)').matches)
    setResult(outcome)
    track('question_send', { figure: what, result: outcome })
  }

  return (
    <>
      <button type="button" className={main ? 'play__show' : 'play__reset'} onClick={send}>
        {words.send}
      </button>
      <span className="play__sent" role="status">
        {result === 'copied' && words.sent}
        {result === 'failed' && words.sendFailed}
      </span>
    </>
  )
}
