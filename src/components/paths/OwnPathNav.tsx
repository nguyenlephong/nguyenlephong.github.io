'use client'

import dynamic from 'next/dynamic'
import { useParams } from 'next/navigation'
import { missingChunk } from '@/components/missing-chunk'
import { useOwnPath } from './use-own-path'

// Few readers have a path of their own, so its words and markup stay out of every article.
const OwnPathCard = dynamic(() => import('./OwnPathCard').catch(missingChunk), { ssr: false })

/** For an article on the path a reader has put together: its next stop. */
export default function OwnPathNav() {
  // From the address, not from props: those would add to the HTML of every article.
  const { locale, slug } = useParams<{ locale: 'en' | 'vi'; slug: string }>()
  const stops = useOwnPath(locale)
  const at = stops.findIndex((stop) => stop.slug === slug)
  return at < 0 ? null : <OwnPathCard locale={locale} stops={stops} at={at} />
}
