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

  // Safari only lets a click copy when nothing slow comes first, so the code loads as the reader reaches the button.
  const brief = useRef<Awaited<ReturnType<typeof loadBrief>> | null>(null)
  const preload = () => {
    loadBrief().then(
      (loaded) => (brief.current = loaded),
      () => {}, // The click tries again and says so if it fails.
    )
  }

  const copy = async () => {
    const loaded = brief.current ?? (await loadBrief().catch(() => null))
    let result = 'failed'
    if (loaded) {
      const [dom, { fitWords }] = loaded
      result = await dom.sendBrief(dom.composeBrief(fitWords(locale), dom.DEFAULT_BRIEF_REFS), false)
    }
    track('cv_brief_copy', { source: 'contact', method: 'copy', result })
    const next = result === 'copied' ? 'copied' : 'failed'
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState('idle'), next === 'copied' ? 2000 : 4000)
    setState(next)
  }

  const shown = { idle: label, copied, failed }[state]
  return (
    <button type="button" className={className} onPointerEnter={preload} onFocus={preload} onClick={copy}>
      <span aria-live="polite">{shown}</span>
    </button>
  )
}
