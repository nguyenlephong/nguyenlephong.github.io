import { readFileSync } from "node:fs";

const PAGES = {
  blog: "src/app/[locale]/(site)/blog/[category]/[slug]/page.tsx",
  notes: "src/app/[locale]/(site)/notes/[slug]/page.tsx"
};

/** Files both article pages render through. */
const SHARED = [
  "src/lib/seo/article-seo.ts",
  "src/components/seo/JsonLd.tsx",
  "src/components/content/ArticleParts.tsx"
];

/** One article page plus its shared files, so a check follows code that moves between them. */
export function readArticleSource(surface) {
  return [PAGES[surface], ...SHARED]
    .map((file) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8"))
    .join("\n");
}
