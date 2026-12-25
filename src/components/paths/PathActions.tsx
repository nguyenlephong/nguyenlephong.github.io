'use client'

import { useState } from 'react'
import { track } from '@/lib/analytics'
import { savePages } from '@/components/offline/save-pages'
import { shareText } from '@/lib/share-text'
import { readingCalendar, type Reading } from './calendar'
import { fillWords } from './paths-math'

export interface PathActionWords {
  send: string
  sent: string
  sendFailed: string
  daily: string
  dailyDone: string
  offline: string
  offlineWait: string
  offlineDone: string
  offlineSome: string
  offlineNone: string
}

interface PathActionsProps {
  id: string
  /** What the link opens, when that is more than the id. */
  hash?: string
  /** "I want to buy a home: 5 stops, 61 minutes in all" */
  sentence: string
  /** `url` is a path here; the page adds its own origin. */
  readings: readonly Reading[]
  words: PathActionWords
}

function saveFile(name: string, text: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }))
  link.download = name
  link.click()
  // The browser reads the address after the click returns.
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/** What a reader can take away from a path: a link for a friend, or a reminder a day. */
export default function PathActions({ id, hash = id, sentence, readings, words }: Readonly<PathActionsProps>) {
  const [said, setSaid] = useState('')
  const [saving, setSaving] = useState(false)

  const send = async () => {
    const { origin, pathname } = window.location
    const result = await shareText(`${sentence} ${origin}${pathname}#${hash}`, window.matchMedia('(pointer: coarse)').matches)
    setSaid(result === 'copied' ? words.sent : result === 'failed' ? words.sendFailed : '')
    track('paths_take', { action: 'send', path: id, result })
  }
  const remind = () => {
    const full = readings.map((reading) => ({ ...reading, url: window.location.origin + reading.url }))
    saveFile(`${id}.ics`, readingCalendar(id, sentence, full, new Date()))
    setSaid(words.dailyDone)
    track('paths_take', { action: 'calendar', path: id })
  }
  const keep = async () => {
    if (saving) return
    const count = readings.length
    const wait = (saved: number) => setSaid(fillWords(words.offlineWait, { saved, count }))
    setSaving(true)
    wait(0)
    const saved = await savePages(readings.map(({ url }) => url), wait)
    setSaving(false)
    setSaid(fillWords(saved === count ? words.offlineDone : saved > 0 ? words.offlineSome : words.offlineNone, { saved, count }))
    track('paths_take', { action: 'offline', path: id, result: `${saved}/${count}` })
  }

  return (
    <p className="paths__take">
      <button type="button" onClick={remind}>
        {words.daily}
      </button>
      <button type="button" onClick={() => void send()}>
        {words.send}
      </button>
      <button type="button" aria-disabled={saving} onClick={() => void keep()}>
        {words.offline}
      </button>
      <span role="status">{said}</span>
    </p>
  )
}
