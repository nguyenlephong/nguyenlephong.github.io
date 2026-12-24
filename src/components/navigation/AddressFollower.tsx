'use client'

import { Suspense, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'

function Follower({ onChange }: { onChange: () => void }) {
  const search = useSearchParams().toString()
  useEffect(() => {
    onChange()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])
  return null
}

/** Renders nothing. On its own so that only this part, not the page around it, waits for the browser's address. */
export default function AddressFollower({ onChange }: { onChange: () => void }) {
  return (
    <Suspense fallback={null}>
      <Follower onChange={onChange} />
    </Suspense>
  )
}
