"use client";

import CardBody from "@/components/content/CardBody";
import IntentPrefetchLink from "@/components/navigation/IntentPrefetchLink";
import { track } from "@/lib/analytics";
import type { NoteSearchItem } from "@/lib/content/search-index";

interface NoteCardProps {
  note: NoteSearchItem;
  /** Translated topic name shown as a chip */
  topicLabel: string;
  /** Topic accent colour (drives chip + hover) */
  topicColor: string;
  /** Active locale, used to format the publish date */
  locale: string;
  /** Locale that owns the linked article body. Defaults to the active locale. */
  contentLocale?: string;
  /** Pre-translated reading-time string, e.g. "12 min read" */
  readingLabel: string;
  /** View count injected client-side; shown only when >= 100 */
  viewCount?: number;
  /** Translated "views" label */
  viewsLabel?: string;
  /** Listing surface that produced this card click. */
  source?: string;
}

export default function NoteCard({
  note,
  topicLabel,
  topicColor,
  locale,
  contentLocale = locale,
  readingLabel,
  viewCount,
  viewsLabel,
  source = "notes_explorer"
}: NoteCardProps) {
  return (
    <article
      className="blog-card"
      style={{ "--blog-accent": topicColor } as React.CSSProperties}
    >
      <IntentPrefetchLink
        href={`/notes/${note.slug}`}
        locale={contentLocale}
        className="blog-card__link"
        onClick={() => {
          track("notes_card_click", {
            content_surface: "notes",
            content_category: note.topic ?? null,
            content_slug: note.slug,
            source
          });
        }}
      >
        <CardBody
          kicker={topicLabel}
          heading="h2"
          title={note.title}
          summary={note.cardSummary}
          date={note.date}
          locale={locale}
          readingLabel={readingLabel}
          viewCount={viewCount}
          viewsLabel={viewsLabel}
        />
      </IntentPrefetchLink>
    </article>
  );
}
