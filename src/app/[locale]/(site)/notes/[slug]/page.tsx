import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LOCALE_LABELS, routing } from "@/i18n/routing";
import { PROFILE_URL, SITE_URL } from "@/app/seo.config";
import { buildArticleDescription } from "@/lib/seo/article-description";
import {
  breadcrumbLd,
  buildArticleMetadata,
  faqLd,
  reviewedPageLd
} from "@/lib/seo/article-seo";
import { feedAlternateTypes } from "@/lib/seo/content-feeds";
import { canonicalFor, resolveContentLocale } from "@/lib/seo/locale";
import { extractArticleReferenceCitations } from "@/lib/content/article-html";
import {
  buildArticleOutline,
  MIN_OUTLINE_ITEMS,
  opensWithPunctuation
} from "@/lib/content/article-outline";
import {
  getTopic,
  getNoteHub,
  getNoteContentLocales,
  getTopicReadingContext,
  listNoteParams,
  listNotes,
  loadNote
} from "@/lib/notes/data";
import {
  buildNotesTopicHref,
  FALLBACK_TOPIC_COLOR
} from "@/lib/notes/urls";
import { articleTagLinks } from "@/lib/blog/article-header";
import { linkedSlugs } from "@/lib/content/mention-text";
import { listMentions } from "@/lib/content/mentions";
import { rankRelated } from "@/lib/content/related";
import { isContentHubLocale } from "@/lib/content/route-contract";
import type { NoteMeta } from "@/lib/notes/types";
import { resolveNoteAuthorIdentity } from "@/lib/notes/authorship";
import { noteCoverUrl } from "@/lib/og/article-cover";
import BlogContent from "@/components/article/BlogContent";
import BlogToc from "@/components/article/BlogToc";
import ArticleReaderTools from "@/components/article/ArticleReaderTools";
import IntentPrefetchLink from "@/components/navigation/IntentPrefetchLink";
import BlogViewCount from "@/components/article/BlogViewCount";
import BlogShareDock from "@/components/article/BlogShareDock";
import BlogReadingTracker from "@/components/article/BlogReadingTracker";
import ContentHubReadingTracker from "@/components/article/ContentHubReadingTracker";
import { EngagementProvider } from "@/components/article/EngagementProvider";
import LocalizedArticleFallback from "@/components/content/LocalizedArticleFallback";
import JsonLd from "@/components/seo/JsonLd";
import ArticleMentions from "@/components/content/ArticleMentions";
import ArticlePathNav from "@/components/content/ArticlePathNav";
import ArticleRelatedLinks from "@/components/content/ArticleRelatedLinks";
import {
  ArticleAuthorBox,
  ArticleByline
} from "@/components/content/ArticleAuthor";
import {
  ArticleFaq,
  ArticlePrevNext,
  ArticleReactions,
  ArticleTags
} from "@/components/content/ArticleParts";
import "../notes.css";
import "../../blog/blog.css";
import ArticleDates from "@/components/content/ArticleDates";

type Props = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams() {
  if (process.env.NODE_ENV === "development") return [];
  return listNoteParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const contentLocales = getNoteContentLocales(slug);
  const { canonicalLocale, hasLocalizedContent } = resolveContentLocale(locale, contentLocales);
  const note = loadNote(slug, canonicalLocale);
  if (!note) return { title: "Not found" };

  const profileUrl = resolveNoteAuthorIdentity(note.author)?.profileUrl;
  return buildArticleMetadata({
    article: note,
    path: `/notes/${slug}`,
    canonicalLocale,
    contentLocales,
    hasLocalizedContent,
    authors: profileUrl ? [profileUrl] : undefined,
    feedTypes: await feedAlternateTypes("notes", canonicalLocale)
  });
}

function neighborLink({ slug, title }: NoteMeta) {
  return { href: `/notes/${slug}`, title };
}

export default async function NotePage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const contentLocales = getNoteContentLocales(slug);
  const { canonicalLocale, hasLocalizedContent } = resolveContentLocale(locale, contentLocales);
  const note = loadNote(slug, canonicalLocale);
  if (!note) notFound();

  if (!hasLocalizedContent) {
    const fallbackT = await getTranslations({
      locale,
      namespace: "ContentFallback"
    });
    return (
      <LocalizedArticleFallback
        articlePath={`/notes/${slug}`}
        availableVariants={contentLocales.map((contentLocale) => ({
          label: fallbackT("action", {
            language: LOCALE_LABELS[contentLocale].name
          }),
          locale: contentLocale
        }))}
        className="blog-article blog-article--ocean notes-reading"
        requestedLocale={locale}
        slug={slug}
        surface="notes"
        title={note.title}
        titleLocale={canonicalLocale}
        labels={{
          description: fallbackT("description"),
          eyebrow: fallbackT("eyebrow")
        }}
      />
    );
  }

  const t = await getTranslations({ locale, namespace: "Pages.notes" });
  const tReader = await getTranslations({ locale, namespace: "ReaderTools" });
  const tSite = await getTranslations({ locale, namespace: "SiteIndex" });
  const canonical = canonicalFor(canonicalLocale, `/notes/${slug}`);
  const outline = buildArticleOutline(note.html);
  // The FAQ renders after the body, so the contents list has to be told about it.
  if (note.faqs?.length) outline.items.push({ id: "notes-faq-heading", text: t("faqHeading"), level: 2 });
  const hasToc = outline.items.length >= MIN_OUTLINE_ITEMS;
  const share = {
    url: canonical,
    title: note.title,
    surface: "notes" as const,
    category: "notes",
    slug,
    labels: {
      share: t("engagement.share"),
      copyLink: t("engagement.copyLink"),
      copied: t("engagement.copied"),
      copyFailed: tReader("copyFailed"),
      nativeShare: tReader("nativeShare")
    }
  };
  const description =
    note.seoDescription ??
    (note.summary || buildArticleDescription(note.html));
  const authorIdentity = resolveNoteAuthorIdentity(note.author);

  const topic = note.topic ? getTopic(note.topic, locale) : null;
  const topicHub = note.topic ? getNoteHub(note.topic, locale) : null;
  const topicReading = getTopicReadingContext(slug, locale);
  const relatedT = await getTranslations({
    locale,
    namespace: "ArticleRelated"
  });
  const visibleNotes = listNotes(locale);
  const currentMeta = visibleNotes.find((entry) => entry.slug === slug);
  const adjacentSlugs = new Set(
    [topicReading?.prev?.slug, topicReading?.next?.slug].filter(
      (value): value is string => Boolean(value)
    )
  );
  const mentions = isContentHubLocale(locale)
    ? listMentions(slug, locale, adjacentSlugs)
    : [];
  const relatedNotes = currentMeta
    ? rankRelated(currentMeta, visibleNotes, {
        exclude: new Set([
          ...adjacentSlugs,
          ...mentions.map((mention) => mention.slug),
          ...linkedSlugs(note.html)
        ])
      })
    : [];
  const relatedItems = relatedNotes.map((related) => ({
    href: `/notes/${related.slug}`,
    title: related.title,
    kicker:
      (related.topic && getTopic(related.topic, locale)?.label) || t("title"),
    meta: t("readingTime", { minutes: related.readingMinutes }),
    slug: related.slug
  }));
  const topicColor = topic?.color ?? FALLBACK_TOPIC_COLOR;
  const tagLinks = articleTagLinks(note.tags, topic ? [topic.label] : [], "/notes");
  const topicHref = topic ? buildNotesTopicHref(topic.id) : null;
  const bookSourceCard = note.book ? (
    <section className="notes-source-card" aria-label={t("source.heading")}>
      <p className="notes-source-card__eyebrow">{t("source.heading")}</p>
      <dl className="notes-source-card__grid">
        <div>
          <dt>{t("source.title")}</dt>
          <dd>{note.book.title}</dd>
        </div>
        {note.book.originalTitle && (
          <div>
            <dt>{t("source.originalTitle")}</dt>
            <dd>{note.book.originalTitle}</dd>
          </div>
        )}
        <div>
          <dt>{t("source.authors")}</dt>
          <dd>{note.book.authors.join(", ")}</dd>
        </div>
        {note.book.contributors && note.book.contributors.length > 0 && (
          <div>
            <dt>{t("source.contributors")}</dt>
            <dd>{note.book.contributors.join(", ")}</dd>
          </div>
        )}
        {note.book.publisher && (
          <div>
            <dt>{t("source.publisher")}</dt>
            <dd>{note.book.publisher}</dd>
          </div>
        )}
        {note.book.published && (
          <div>
            <dt>{t("source.published")}</dt>
            <dd>{note.book.published}</dd>
          </div>
        )}
        {note.book.isbn && (
          <div>
            <dt>{t("source.isbn")}</dt>
            <dd>{note.book.isbn}</dd>
          </div>
        )}
      </dl>
      {note.book.note && (
        <p className="notes-source-card__note">{note.book.note}</p>
      )}
    </section>
  ) : null;

  const citations = extractArticleReferenceCitations(note.html);
  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": canonical + "#article",
    headline: note.title,
    description,
    inLanguage: canonicalLocale,
    url: canonical,
    image: noteCoverUrl(slug),
    mainEntityOfPage: canonical,
    datePublished: note.date,
    dateModified: note.updated ?? note.date,
    timeRequired: `PT${Math.max(1, Math.round(note.readingMinutes))}M`,
    ...(topic ? { articleSection: topic.label } : {}),
    ...(note.contentMode ? { genre: note.contentMode } : {}),
    keywords: note.tags.join(", "),
    ...(authorIdentity ? { author: authorIdentity.structuredData } : {}),
    ...(note.book
      ? {
          about: {
            "@type": "Book",
            name: note.book.originalTitle ?? note.book.title,
            alternateName: note.book.title,
            author: note.book.authors.map((name) => ({
              "@type": "Person",
              name
            }))
          }
        }
      : {}),
    ...(citations.length > 0
      ? {
          citation: citations.map((reference) => ({
            "@type": "CreativeWork",
            name: reference.name,
            url: reference.url
          }))
        }
      : {}),
    publisher: {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: "Nguyen Le Phong",
      url: PROFILE_URL
    },
    isPartOf: topicHub
      ? {
          "@type": "CollectionPage",
          "@id": `${canonicalFor(
            canonicalLocale,
            `/notes/topics/${topicHub.topic}`
          )}#collection`
        }
      : {
          "@type": "CollectionPage",
          "@id": `${canonicalFor(canonicalLocale, "/notes")}#notes`
        }
  };

  const breadcrumbs = [
    { name: t("title"), item: canonicalFor(canonicalLocale, "/notes") },
    ...(topicHub
      ? [
          {
            name: topicHub.title,
            item: canonicalFor(canonicalLocale, `/notes/topics/${topicHub.topic}`)
          }
        ]
      : []),
    { name: note.title, item: canonical }
  ];

  return (
    <EngagementProvider category="notes" slug={slug}>
      <main
        className={`blog-article blog-article--ocean notes-reading${
          hasToc ? " blog-article--with-toc" : ""
        }`}
        data-no-dropcap={opensWithPunctuation(note.html) ? "" : undefined}
        data-content-locales={contentLocales.join(" ")}
        data-content-locale-fallback="/notes"
        style={{ "--topic-color": topicColor } as React.CSSProperties}
      >
        <JsonLd data={articleLd} />
        <JsonLd
          data={reviewedPageLd({ article: note, canonical, description, locale: canonicalLocale })}
        />
        <JsonLd data={breadcrumbLd(breadcrumbs)} />
        <JsonLd data={faqLd(note.faqs, canonical)} />

        {topicHub ? (
          <ContentHubReadingTracker
            category="notes"
            slug={slug}
            readingMinutes={note.readingMinutes}
            surface="notes"
          />
        ) : (
          <BlogReadingTracker
            category="notes"
            slug={slug}
            readingMinutes={note.readingMinutes}
            surface="notes"
          />
        )}
        <div className="blog-article__main">
          <div className="blog-article__reader">
            <BlogShareDock {...share} />
            <div className="blog-article__reader-content">
              <nav className="blog-breadcrumb" aria-label={tSite("breadcrumbLabel")}>
                <IntentPrefetchLink href="/notes">{t("title")}</IntentPrefetchLink>
                {topic && (
                  <>
                    <span aria-hidden="true">/</span>
                    {topicHub ? (
                      <Link
                        href={`/notes/topics/${topicHub.topic}`}
                        prefetch={false}
                        data-content-hub-action="hub"
                        data-content-hub-kind="notes_topic"
                        data-content-hub-id={topicHub.topic}
                        data-content-hub-page="1"
                        data-source="notes_article_breadcrumb"
                      >
                        {topic.label}
                      </Link>
                    ) : (
                      <IntentPrefetchLink href={topicHref ?? "/notes"}>
                        {topic.label}
                      </IntentPrefetchLink>
                    )}
                  </>
                )}
                <span aria-hidden="true">/</span>
                <span>{note.title}</span>
              </nav>

              <header className="blog-article__head">
                <h1 className="blog-article__title">{note.title}</h1>
                <p className="blog-article__summary">{note.summary}</p>
                <div className="blog-article__meta">
                  {authorIdentity?.profileUrl && (
                    <>
                      <ArticleByline locale={locale} name={authorIdentity.name} />
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <ArticleDates locale={locale} date={note.date} updated={note.updated} />
                  <span aria-hidden="true">·</span>
                  <span>
                    {t("readingTime", { minutes: note.readingMinutes })}
                  </span>
                  <BlogViewCount label={t("engagement.views")} />
                </div>
                {hasToc && (
                  <BlogToc
                    items={outline.items}
                    label={t("onThisPage")}
                    surface="notes"
                    variant="inline"
                    jumpLabel={tReader("jumpToContents")}
                  />
                )}
              </header>

              <BlogContent html={outline.html} locale={locale} />

              <ArticleFaq
                headingId="notes-faq-heading"
                heading={t("faqHeading")}
                faqs={note.faqs}
                locale={locale}
              />

              {bookSourceCard}

              <ArticleTags locale={locale} links={tagLinks} />

              <ArticleReactions t={t} surface="notes" category="notes" slug={slug} />

              {authorIdentity?.profileUrl && (
                <ArticleAuthorBox locale={locale} name={authorIdentity.name} feed="notes" />
              )}
            </div>
          </div>

          <ArticlePathNav slug={slug} locale={locale} />

          <ArticleMentions
            heading={relatedT("mentionsHeading")}
            items={mentions}
          />

          <ArticleRelatedLinks
            heading={relatedT("notesHeading")}
            intro={relatedT("notesIntro")}
            items={relatedItems}
          />

          {topicReading && (
            <ArticlePrevNext
              label={
                topicReading.scope === "topic" && topicReading.topic
                  ? topicReading.topic.label
                  : t("title")
              }
              previousLabel={t("previously")}
              nextLabel={t("nextUp")}
              prev={topicReading.prev && neighborLink(topicReading.prev)}
              next={topicReading.next && neighborLink(topicReading.next)}
            />
          )}

          <footer className="blog-article__footer">
            <IntentPrefetchLink href="/notes" className="blog-back">
              ← {t("backToNotes")}
            </IntentPrefetchLink>
          </footer>
        </div>

        {hasToc && (
          <aside className="blog-article__toc">
            <BlogToc items={outline.items} label={t("onThisPage")} surface="notes" />
          </aside>
        )}
      </main>
      <ArticleReaderTools locale={locale} share={share} readingMinutes={note.readingMinutes} />
    </EngagementProvider>
  );
}
