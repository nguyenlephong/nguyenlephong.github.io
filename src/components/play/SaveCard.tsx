'use client'

import { useState } from 'react'
import { track } from '@/lib/analytics'
import { askLab } from './lab/ask-lab'
import type { CardTask } from './lab/card'

interface SaveCardProps {
  card: () => Omit<CardTask, 'type' | 'dark'>
  words: { save: string; busy: string; failed: string }
}

/** The share sheet on a phone, a file elsewhere. */
async function handOver(picture: Blob): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([picture], 'guess-first.png', { type: 'image/png' })
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  // The browser reads the address after the click returns.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  return 'saved'
}

const isDark = () => {
  const theme = document.documentElement.dataset['theme']
  return theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
}

export default function SaveCard({ card, words }: Readonly<SaveCardProps>) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')

  const save = async () => {
    setState('busy')
    try {
      const picture = await askLab({ type: 'card', dark: isDark(), ...card() })
      track('guess_card', { result: await handOver(picture) })
      setState('idle')
    } catch {
      track('guess_card', { result: 'failed' })
      setState('failed')
    }
  }

  return (
    <>
      <button
        type="button"
        className="play__reset"
        aria-disabled={state === 'busy'}
        onClick={() => state !== 'busy' && void save()}
      >
        {words.save}
      </button>
      <span className="play__sent" role="status">
        {state === 'busy' && words.busy}
        {state === 'failed' && words.failed}
      </span>
    </>
  )
}
