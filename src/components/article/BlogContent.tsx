import {
  enhanceArticleTables,
  hasArticleDiagram,
  hasArticlePicture,
  hasArticleDiagramSteps,
  localizeArticleHtmlLinks
} from "@/lib/content/article-html";
import PlaySlot from "@/components/play/PlaySlot";
import type { PlayId } from "@/components/play/figure";
import ArticleEnhancers from "./ArticleEnhancers";

/** Where an article asks the reader to guess; one per article. */
const PLAY_SLOT = /<div data-play="([a-z-]+)"><\/div>/;

interface BlogContentProps {
  readonly html: string;
  readonly locale: string;
}

/**
 * Render trusted repository-authored HTML as a Server Component. Locale-aware
 * links are present in the exported document before hydration.
 */
export default function BlogContent({ html, locale }: BlogContentProps) {
  const localizedHtml = enhanceArticleTables(
    localizeArticleHtmlLinks(html, locale),
    locale
  );
  const code = localizedHtml.includes("<pre");
  const pictures = hasArticlePicture(localizedHtml);
  const diagram = hasArticleDiagram(localizedHtml);
  const steps = hasArticleDiagramSteps(localizedHtml);

  const [before = "", play, after] = localizedHtml.split(PLAY_SLOT);

  return (
    <>
      {play && after !== undefined ? (
        <div data-article-content>
          <div className="blog-content" dangerouslySetInnerHTML={{ __html: before }} />
          <PlaySlot id={play as PlayId} locale={locale === "vi" ? "vi" : "en"} />
          <div className="blog-content" data-continued dangerouslySetInnerHTML={{ __html: after }} />
        </div>
      ) : (
        <div
          className="blog-content"
          data-article-content
          dangerouslySetInnerHTML={{ __html: localizedHtml }}
        />
      )}
      {(pictures || code || diagram || steps) && (
        <ArticleEnhancers locale={locale} pictures={pictures} code={code} diagram={diagram} steps={steps} />
      )}
    </>
  );
}
