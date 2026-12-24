'use client'
// Entry points to the fit check and the forwarded brief. Only these few lines ship with the page: the dialog,
// its words and the brief builder load on the first click.
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocale } from 'next-intl'
import { missingChunk } from '@/components/missing-chunk'
import { track } from '@/lib/analytics'

const loadBrief = () => Promise.all([import('./fit-dom'), import('./fit-words')])
const FitDialog = dynamic(() => import('./FitDialog').catch(missingChunk), { ssr: false })

interface FitButtonProps {
  source: 'hero' | 'contact'
  className: string
  children: ReactNode
}

export function FitButton({ source, className, children }: Readonly<FitButtonProps>) {
  const locale = useLocale()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && <FitDialog locale={locale} source={source} onClose={() => setOpen(false)} />}
    </>
  )
}

interface BriefButtonProps {
  className: string
  label: ReactNode
  copied: ReactNode
  failed: string
}

export function BriefButton({ className, label, copied, failed }: Readonly<BriefButtonProps>) {
  const locale = useLocale()
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = async () => {
    let next: 'copied' | 'failed' = 'copied'
    const text = loadBrief().then(([dom, { fitWords }]) => dom.composeBrief(fitWords(locale), dom.DEFAULT_BRIEF_REFS))
    try {
      if (typeof ClipboardItem === 'undefined') await navigator.clipboard.writeText(await text)
      else {
        // The write starts inside the click and waits for the text: Safari refuses one that starts after a download.
        const blob = text.then((words) => new Blob([words], { type: 'text/plain' }))
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })])
      }
    } catch {
      next = 'failed'
    }
    track('cv_brief_copy', { source: 'contact', method: 'copy', result: next })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState('idle'), next === 'copied' ? 2000 : 4000)
    setState(next)
  }

  const shown = { idle: label, copied, failed }[state]
  return (
    <button type="button" className={className} onClick={copy}>
      <span aria-live="polite">{shown}</span>
    </button>
  )
}
