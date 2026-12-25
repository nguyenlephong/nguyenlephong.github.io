// One article a day as a calendar file (RFC 5545). Pure, so tests can load it.

export interface Reading {
  title: string
  url: string
  note: string
  minutes: number
}

const HOUR = 20
const pad = (value: number) => String(value).padStart(2, '0')

/** Commas, semicolons, backslashes and new lines mean something in the format. */
const escapeText = (text: string) => text.replace(/[\\;,]/g, (char) => `\\${char}`).replace(/\r?\n/g, '\\n')

/** A line may hold 75 bytes; the rest goes on, after a space. Vietnamese letters take up to three bytes each. */
function fold(line: string): string {
  const size = new TextEncoder()
  const lines = ['']
  let bytes = 0
  for (const char of line) {
    const more = size.encode(char).length
    if (bytes + more > 74) {
      lines.push('')
      bytes = 0
    }
    lines[lines.length - 1] += char
    bytes += more
  }
  return lines.join('\r\n ')
}

/** Eight in the evening of the reader's own clock, from the day after `today`, a day for each article. */
export function readingCalendar(id: string, name: string, readings: readonly Reading[], today: Date): string {
  const stamp = `${today.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`
  const events = readings.flatMap(({ title, url, note, minutes }, index) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index + 1)
    const start = `${day.getFullYear()}${pad(day.getMonth() + 1)}${pad(day.getDate())}T${pad(HOUR)}0000`
    return [
      'BEGIN:VEVENT',
      `UID:${id}-${index + 1}-${start}@nguyenlephong.github.io`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DURATION:PT${minutes}M`,
      `SUMMARY:${escapeText(title)}`,
      `DESCRIPTION:${escapeText(note ? `${note}\n${url}` : url)}`,
      `URL:${url}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(title)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    ]
  })
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//nguyenlephong.github.io//Reading paths//EN',
    `X-WR-CALNAME:${escapeText(name)}`,
    ...events,
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
