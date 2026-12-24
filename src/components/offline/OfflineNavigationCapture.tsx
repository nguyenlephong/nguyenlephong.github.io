'use client'

import { useEffect } from 'react'
import { isPlainClick, siteLink } from '@/components/navigation/plain-link'

export default function OfflineNavigationCapture() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (typeof navigator === 'undefined' || navigator.onLine) return
      if (event.defaultPrevented || !isPlainClick(event)) return

      const link = siteLink(event.target)
      if (!link) return
      const { pathname, search } = window.location
      if (link.pathname === pathname && link.search === search && link.hash) return

      event.preventDefault()
      // A full document load on purpose: offline, the service worker answers it from its cache.
      window.location.assign(link.href)
    }

    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  return null
}
