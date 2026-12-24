'use client'

import { useEffect } from 'react'
import type { GlobalSearchConfig } from '@/lib/content/search-index'

const ARTICLE_LINK = '[data-article-content] a:is([href*="/blog/"], [href*="/notes/"])'

/** Shows what an article link leads to on mouse hover or keyboard focus. Touch keeps plain links. */
export default function LinkPreviews({ config }: Readonly<{ config: GlobalSearchConfig }>) {
  useEffect(() => {
    const onIntent = (event: Event) => {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>(ARTICLE_LINK)
      if (!link || link.origin !== window.location.origin) return
      if (event instanceof PointerEvent ? event.pointerType !== 'mouse' : !link.matches(':focus-visible')) return
      // Without the card the link still works.
      void import('./link-preview').then(({ previewLink }) => previewLink(link, config)).catch(() => {})
    }
    document.addEventListener('pointerover', onIntent)
    document.addEventListener('focusin', onIntent)
    return () => {
      document.removeEventListener('pointerover', onIntent)
      document.removeEventListener('focusin', onIntent)
      // A link that leaves with its page never says the pointer left it.
      document.querySelector('.link-preview')?.remove()
    }
  }, [config])

  return null
}
