import type { Metadata } from 'next'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import { absoluteUrl } from '@/app/seo.config'
import PageTracker from '@/components/analytics/PageTracker'
import AppsLinkTracker from '@/components/analytics/AppsLinkTracker'
import EnglishPracticeApp from '@/components/apps/english/EnglishPracticeApp'
import { shareCard } from '@/lib/og/share-card'
import { resolveStaticPageLocalization } from '@/lib/seo/static-page-localization'
import './english.css'

// Trang chỉ có tiếng Việt, ở locale nào cũng vậy.
const TITLE = 'E-Slang: ôn từ tiếng Anh đã học'
const DESCRIPTION = 'Lật thẻ, điền từ, quiz và nghe. Từ nào hay quên thì gặp lại sớm hơn.'

type Props = { params: Promise<{ locale: string }> }

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const { contentLocale } = resolveStaticPageLocalization('apps', locale)
  const appsSeo = await getTranslations({ locale: contentLocale, namespace: 'SEO.apps' })
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: `/${locale}/apps/english` },
    robots: { index: false, follow: false },
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(`/${locale}/apps/english`),
      type: 'website',
      images: [shareCard(contentLocale, '/apps', appsSeo('title'))],
    },
    twitter: {
      card: 'summary_large_image',
      title: TITLE,
      description: DESCRIPTION,
    },
  }
}

export default async function EnglishAppPage({ params }: Props) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  return (
    <main className="english-page">
      <PageTracker page="apps" eventName="apps_view" section="english_practice" />
      <AppsLinkTracker />
      <div className="container">
        <EnglishPracticeApp locale={locale} />
      </div>
    </main>
  )
}
