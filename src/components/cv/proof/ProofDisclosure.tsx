'use client'
// "How it was measured" under an Experience bullet. Only the summary ships with the page; the card's words
// load on first open, so the homepage HTML stays inside its budget and pays nothing for readers who never ask.
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { track } from '@/lib/analytics'

const ProofCard = dynamic(() => import('./ProofCard'), { ssr: false })

interface ProofDisclosureProps {
  cardKey: string
  locale: string
  label: string
}

export default function ProofDisclosure({ cardKey, locale, label }: Readonly<ProofDisclosureProps>) {
  const [opened, setOpened] = useState(false)
  return (
    <details
      className="xp-more xp-proof"
      onToggle={(event) => {
        if (!event.currentTarget.open || opened) return
        setOpened(true)
        track('cv_proof_open', { proof: cardKey })
      }}
    >
      <summary>{label}</summary>
      {opened && <ProofCard cardKey={cardKey} locale={locale} />}
    </details>
  )
}
