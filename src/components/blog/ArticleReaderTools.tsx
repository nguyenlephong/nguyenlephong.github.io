import { getTranslations } from 'next-intl/server'
import BlogReaderTools from './BlogReaderTools'
import QuoteShare from './QuoteShare'
import ResumeReading from './ResumeReading'
import type { ArticleShareProps } from './useArticleShare'

/**
 * The article's floating reader cluster: back to top with reading progress,
 * plus one sheet for share, font, background and language. Rendered by the
 * article page after `<main>` so it is its own complementary landmark.
 */
export default async function ArticleReaderTools({
  locale,
  share,
  readingMinutes,
}: {
  locale: string
  share: ArticleShareProps
  readingMinutes: number
}) {
  const t = await getTranslations({ locale, namespace: 'ReaderTools' })

  return (
    <>
      <ResumeReading
        kind={share.surface ?? 'blog'}
        title={share.title}
        minutes={readingMinutes}
        labels={await resumeLabels(locale, 'eyebrow')}
      />
      <QuoteShare
        url={share.url}
        title={share.title}
        surface={share.surface ?? 'blog'}
        slug={share.slug}
        labels={{
          copy: t('quote.copy'),
          copied: t('quote.copied'),
          share: t('quote.share'),
          failed: t('quote.failed'),
        }}
      />
      <BlogReaderTools
        share={share}
        labels={{
          label: t('label'),
          reading: t('reading'),
          scrollTop: t('scrollTop'),
          scrollBottom: t('scrollBottom'),
          font: t('font'),
          background: t('background'),
          language: t('language'),
        }}
      />
    </>
  )
}

/** Labels for the resume card, shared by articles ('eyebrow') and the /blog and /notes indexes ('continueEyebrow'). */
export async function resumeLabels(locale: string, eyebrow: 'eyebrow' | 'continueEyebrow') {
  const t = await getTranslations({ locale, namespace: 'ReaderTools.resume' })
  return {
    eyebrow: t(eyebrow),
    minutesLeft: t('minutesLeft', { minutes: '{minutes}' }),
    action: t('action'),
    dismiss: t('dismiss'),
  }
}
