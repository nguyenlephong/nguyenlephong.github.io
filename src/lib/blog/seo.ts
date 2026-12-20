/**
 * Compatibility exports for older content modules. Locale identity lives at
 * the neutral SEO boundary.
 */
export {
  buildDescription,
  htmlToPlainText,
} from '@/lib/seo/html-text'
export {
  OG_LOCALE_MAP,
  canonicalFor,
  localeAlternates,
  localizedPageIdentity,
  ogLocaleFor,
  preferredContentLocale,
} from '@/lib/seo/locale'
