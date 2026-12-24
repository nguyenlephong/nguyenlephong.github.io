'use client'

import { LuCheck, LuCopy } from 'react-icons/lu'
import { useCopyEmail } from '@/components/useCopyEmail'

interface CopyEmailButtonProps {
  email: string
  /** id of the visible address, selected when the clipboard is not available. */
  targetId: string
  source: string
  labels: { copy: string; copied: string; copiedStatus: string; copyFailed: string }
}

/** Labels come in as props, so this works on routes that ship no client messages. */
export default function CopyEmailButton({ email, targetId, source, labels }: Readonly<CopyEmailButtonProps>) {
  const [state, copy] = useCopyEmail(email, source, () => document.getElementById(targetId))

  return (
    <>
      <button type="button" className="about-copy" data-state={state} onClick={copy}>
        {state === 'copied' ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}
        {state === 'copied' ? labels.copied : labels.copy}
      </button>
      <p className="about-copy-status" role="status" aria-live="polite">
        {state === 'copied' && labels.copiedStatus}
        {state === 'failed' && labels.copyFailed}
      </p>
    </>
  )
}
