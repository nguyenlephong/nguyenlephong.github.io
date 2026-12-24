import type { MetadataRoute } from "next";
import { SITE_URL } from "@/app/seo.config";
import { routing } from "@/i18n/routing";
import {
  getPostContentLocales,
  getPostsBySeries,
  getPostsByCategory,
  listBlogArchiveLocales,
  listCategoryPostPairs,
  listCategorySlugs,
  listBlogSeriesHubPages,
  listPosts,
  loadPost
} from "@/lib/blog/data";
import {
  getNoteContentLocales,
  getNotesByHub,
  listNoteHubPages,
  listNotes,
  listNotesArchiveLocales,
  listPublishedNotes,
  loadNote,
  NOTE_CONTENT_LOCALES
} from "@/lib/notes/data";
import { collectionPagePath, isPagedArchivePath, paginate } from "@/lib/content/pagination";
import { GUESS_PATH } from "@/lib/content/guess-quiz";
import { READING_PATHS_PATH } from "@/lib/content/reading-paths";
import { CONTENT_HUB_LOCALES } from "@/lib/content/route-contract";
import { latestNonFutureDate } from "@/lib/seo/dates";
import { BLOG_CONTENT_LOCALES } from "@/lib/blog/locale-visibility";
import { preferredContentLocale } from "@/lib/seo/locale";
import { SITE_INDEX_PATH } from "@/lib/seo/site-index";
import { staticPageSitemapLocales } from "@/lib/seo/static-page-localization";

export const dynamic = "force-static";

const PATHS: Array<{
  path: string;
  priority: number;
  freq: "weekly" | "monthly";
  locales?: readonly string[];
  lastModifiedForLocale?: (locale: string) => Date | undefined;
}> = [
  { path: "", priority: 1, freq: "weekly" },
  {
    path: "/apps",
    priority: 0.9,
    freq: "weekly",
    locales: staticPageSitemapLocales("apps")
  },
  {
    path: "/blog",
    priority: 0.9,
    freq: "weekly",
    locales: BLOG_CONTENT_LOCALES,
    lastModifiedForLocale: (locale) =>
      latestNonFutureDate(
        listPosts(locale).map((post) => post.updated ?? post.date)
      )
  },
  // Studio has native prose in en and vi only; other locales are noindex fallbacks (MEP-54).
  {
    path: "/studio",
    priority: 0.7,
    freq: "monthly",
    locales: staticPageSitemapLocales("studio")
  },
  ...(["checklists", "system-maps", "ai-setup"] as const).map((slug) => ({
    path: `/studio/${slug}`,
    priority: 0.6,
    freq: "monthly" as const,
    locales: staticPageSitemapLocales(`studio/${slug}`)
  })),
  {
    path: "/about",
    priority: 0.8,
    freq: "monthly",
    locales: staticPageSitemapLocales("about")
  },
  {
    path: "/gallery",
    priority: 0.7,
    freq: "monthly",
    locales: staticPageSitemapLocales("gallery")
  },
  {
    // Crawlable HTML index of every article and note, so each is one link away.
    path: SITE_INDEX_PATH,
    priority: 0.8,
    freq: "weekly",
    lastModifiedForLocale: (locale) =>
      latestNonFutureDate([
        ...listPosts(locale).map((post) => post.updated ?? post.date),
        ...(NOTE_CONTENT_LOCALES as readonly string[]).includes(locale)
          ? listNotes(locale).map((note) => note.updated ?? note.date)
          : []
      ])
  },
  { path: READING_PATHS_PATH, priority: 0.8, freq: "monthly", locales: CONTENT_HUB_LOCALES },
  { path: GUESS_PATH, priority: 0.8, freq: "monthly", locales: CONTENT_HUB_LOCALES },
  {
    path: "/notes",
    priority: 0.85,
    freq: "weekly",
    locales: NOTE_CONTENT_LOCALES,
    lastModifiedForLocale: (locale) =>
      latestNonFutureDate(
        listNotes(locale).map((note) => note.updated ?? note.date)
      )
  }
];

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  const pushPath = (
    path: string,
    priority: number,
    freq: "weekly" | "monthly",
    locales: readonly string[] = routing.locales,
    lastModifiedForLocale?: (locale: string) => Date | undefined
  ) => {
    const languages: Record<string, string> = {};
    for (const locale of locales) {
      languages[locale] = `${SITE_URL}/${locale}${path}`;
    }
    languages["x-default"] = `${SITE_URL}/${preferredContentLocale(locales)}${path}`;

    const paged = isPagedArchivePath(path);
    for (const locale of locales) {
      const lastModified = lastModifiedForLocale?.(locale);
      entries.push({
        url: `${SITE_URL}/${locale}${path}`,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: freq,
        priority,
        ...(paged ? {} : { alternates: { languages } })
      });
    }
  };

  for (const {
    path,
    priority,
    freq,
    locales,
    lastModifiedForLocale
  } of PATHS) {
    pushPath(path, priority, freq, locales, lastModifiedForLocale);
  }

  const blogPageTotal = Math.max(
    ...routing.locales.map(
      (locale) => paginate(listPosts(locale), 1)?.totalPages ?? 1
    )
  );
  for (let page = 2; page <= blogPageTotal; page += 1) {
    const pageLocales = listBlogArchiveLocales(page);
    pushPath(
      collectionPagePath("/blog", page),
      0.75,
      "weekly",
      pageLocales,
      (locale) => {
        const pageData = paginate(listPosts(locale), page);
        return latestNonFutureDate(
          pageData?.items.map((post) => post.updated ?? post.date) ?? []
        );
      }
    );
  }

  const notesPageTotal = Math.max(
    ...NOTE_CONTENT_LOCALES.map(
      (locale) => paginate(listNotes(locale), 1)?.totalPages ?? 1
    )
  );
  for (let page = 2; page <= notesPageTotal; page += 1) {
    const pageLocales = listNotesArchiveLocales(page);
    pushPath(
      collectionPagePath("/notes", page),
      0.7,
      "weekly",
      pageLocales,
      (locale) => {
        const pageData = paginate(listNotes(locale), page);
        return latestNonFutureDate(
          pageData?.items.map((note) => note.updated ?? note.date) ?? []
        );
      }
    );
  }

  for (const { series, page, locales } of listBlogSeriesHubPages()) {
    pushPath(
      collectionPagePath(`/blog/series/${series}`, page),
      0.7,
      "weekly",
      locales,
      (locale) =>
        latestNonFutureDate(
          paginate(getPostsBySeries(series, locale), page)?.items.map(
            (post) => post.updated ?? post.date
          ) ?? []
        )
    );
  }

  for (const { topic, page, locales } of listNoteHubPages()) {
    pushPath(
      collectionPagePath(`/notes/topics/${topic}`, page),
      0.65,
      "weekly",
      locales,
      (locale) =>
        latestNonFutureDate(
          paginate(getNotesByHub(topic, locale), page)?.items.map(
            (note) => note.updated ?? note.date
          ) ?? []
        )
    );
  }

  for (const category of listCategorySlugs()) {
    pushPath(`/blog/${category}`, 0.7, "weekly", BLOG_CONTENT_LOCALES, (locale) =>
      latestNonFutureDate(
        getPostsByCategory(category, locale).map(
          (post) => post.updated ?? post.date
        )
      )
    );
  }

  for (const { category, slug } of listCategoryPostPairs()) {
    pushPath(
      `/blog/${category}/${slug}`,
      0.8,
      "monthly",
      getPostContentLocales(slug),
      (locale) => {
        const post = loadPost(slug, locale);
        return post
          ? latestNonFutureDate([post.updated ?? post.date])
          : undefined;
      }
    );
  }

  for (const note of listPublishedNotes()) {
    pushPath(
      `/notes/${note.slug}`,
      0.8,
      "monthly",
      getNoteContentLocales(note.slug),
      (locale) => {
        const localizedNote = loadNote(note.slug, locale);
        return localizedNote
          ? latestNonFutureDate([localizedNote.updated ?? localizedNote.date])
          : undefined;
      }
    );
  }

  return entries;
}
