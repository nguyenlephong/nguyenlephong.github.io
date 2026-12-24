import { routing } from './routing'

/** Inline-script expression: the language the reader chose here before (next-intl's cookie), else English. */
export const READER_LOCALE_JS = `((document.cookie.match(/NEXT_LOCALE=(${routing.locales.join('|')})\\b/)||[])[1]||"${routing.defaultLocale}")`
