import { decodeHTML } from 'entities'

/** Strip HTML tags, decode entities and collapse whitespace. */
export function htmlToPlainText(html: string): string {
  const text = html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
  return decodeHTML(text).replace(/\s+/g, ' ').trim()
}
