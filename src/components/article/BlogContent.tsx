import {
  enhanceArticleTables,
  hasArticleDiagram,
  hasArticleDiagramSteps,
  localizeArticleHtmlLinks
} from "@/lib/content/article-html";
import ArticleDiagrams from "./ArticleDiagrams";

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
  const diagram = hasArticleDiagram(localizedHtml);
  const steps = hasArticleDiagramSteps(localizedHtml);

  return (
    <>
      <div
        className="blog-content"
        data-article-content
        dangerouslySetInnerHTML={{ __html: localizedHtml }}
      />
      {(diagram || steps) && (
        <ArticleDiagrams locale={locale} diagram={diagram} steps={steps} />
      )}
    </>
  );
}
