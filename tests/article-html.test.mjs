import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  extractArticleReferenceCitations,
  hasArticleDiagram,
  localizeArticleHtmlLinks
} from "../src/lib/content/article-html.ts";
import { readArticleSource } from "./helpers/article-sources.mjs";

test("localizes only repository-authored article links for the active locale", () => {
  const html = [
    '<a href="/blog/architecture/static-export?from=article#tradeoffs">Blog</a>',
    "<a href='/notes/quiet-systems'>Notes</a>",
    '<a href="/thoughts/system-boundaries">Thoughts</a>',
    '<a href="/en/blog/already-localized">Localized</a>',
    '<a href="https://example.com/blog/external">External</a>',
    '<a data-href="/blog/not-an-anchor" href="/about">About</a>'
  ].join("");

  const localized = localizeArticleHtmlLinks(html, "vi");

  assert.match(
    localized,
    /href="\/vi\/blog\/architecture\/static-export\?from=article#tradeoffs"/
  );
  assert.match(localized, /href="\/vi\/notes\/quiet-systems"/);
  assert.match(localized, /href="\/vi\/thoughts\/system-boundaries"/);
  assert.match(localized, /href="\/en\/blog\/already-localized"/);
  assert.match(localized, /href="https:\/\/example\.com\/blog\/external"/);
  assert.match(localized, /data-href="\/blog\/not-an-anchor"/);
  assert.match(localized, /href="\/about"/);
});

test("localizes article hub roots without changing protocol-relative URLs", () => {
  const html = [
    '<a href="/blog">Blog</a>',
    '<a href="/notes?topic=systems">Notes</a>',
    '<a href="//cdn.example.com/blog/image.webp">Asset</a>'
  ].join("");

  assert.equal(
    localizeArticleHtmlLinks(html, "en"),
    [
      '<a href="/en/blog">Blog</a>',
      '<a href="/en/notes?topic=systems">Notes</a>',
      '<a href="//cdn.example.com/blog/image.webp">Asset</a>'
    ].join("")
  );
});

test("uses HTML attribute semantics without rewriting code, comments, or raw text", () => {
  const html = [
    "<a href=/notes/quiet-systems>Unquoted</a>",
    '<a href="&#47;blog/culture/calm-review?from=a&amp;to=b">Entity</a>',
    '<a title=\'example href="/blog/not-the-href"\' href="/notes/real">Real</a>',
    '<code>href="/blog/not-an-attribute"</code>',
    '<!-- <a href="/blog/not-visible">Comment</a> -->',
    '<script>const example = `<a href="/blog/not-runtime">`;</script>'
  ].join("");

  const localized = localizeArticleHtmlLinks(html, "vi");

  assert.match(localized, /href="\/vi\/notes\/quiet-systems"/);
  assert.match(
    localized,
    /href="\/vi\/blog\/culture\/calm-review\?from=a&amp;to=b"/
  );
  assert.match(
    localized,
    /title='example href="\/blog\/not-the-href"' href="\/vi\/notes\/real"/
  );
  assert.match(localized, /<code>href="\/blog\/not-an-attribute"<\/code>/);
  assert.match(localized, /<!-- <a href="\/blog\/not-visible">/);
  assert.match(localized, /<script>.*href="\/blog\/not-runtime".*<\/script>/);
});

test("preserves first-attribute-wins and malformed start-tag semantics", () => {
  const html = [
    '<a href href="/blog/ignored">Boolean first</a>',
    '<a href="/about" href="/blog/ignored">Non-local first</a>',
    '<a href="/blog/first" href="/notes/ignored">Local first</a>',
    '<a href="/blog/unterminated'
  ].join("");

  assert.equal(
    localizeArticleHtmlLinks(html, "vi"),
    [
      '<a href href="/blog/ignored">Boolean first</a>',
      '<a href="/about" href="/blog/ignored">Non-local first</a>',
      '<a href="/vi/blog/first" href="/notes/ignored">Local first</a>',
      '<a href="/blog/unterminated'
    ].join("")
  );
});

test("leaves legacy raw-text containers byte-identical", () => {
  const iframe =
    '<iframe><a href="/blog/not-visible"><figure data-blog-diagram></figure></a></iframe>';
  const pseudoSelfClosingIframe =
    '<iframe/><a href="/blog/not-visible"><figure data-blog-diagram></figure></a></iframe>';
  const plaintext =
    '<plaintext></plaintext><a href="/blog/still-plain"><figure data-blog-diagram></figure></a>';

  for (const html of [iframe, pseudoSelfClosingIframe, plaintext]) {
    assert.equal(localizeArticleHtmlLinks(html, "vi"), html);
    assert.equal(hasArticleDiagram(html), false);
  }
});

test("resumes article transforms after a slash-delimited raw-text closing tag", () => {
  const html = [
    '<script>const example = `<a href="/blog/not-runtime">`;</script/>',
    '<a href="/blog/visible">Visible</a>',
    '<figure data-blog-diagram="x"></figure>'
  ].join("");

  assert.equal(
    localizeArticleHtmlLinks(html, "vi"),
    [
      '<script>const example = `<a href="/blog/not-runtime">`;</script/>',
      '<a href="/vi/blog/visible">Visible</a>',
      '<figure data-blog-diagram="x"></figure>'
    ].join("")
  );
  assert.equal(hasArticleDiagram(html), true);
});

test("rejects a locale that cannot be a safe URL path segment", () => {
  assert.throws(
    () => localizeArticleHtmlLinks('<a href="/blog">Blog</a>', "../vi"),
    /Invalid article locale/
  );
});

test("finds diagram figures by their attribute only", () => {
  for (const [html, expected] of [
    ['<figure class="blog-figure" data-blog-diagram="x"></figure>', true],
    ['<figure class="wide" DATA-BLOG-DIAGRAM = "x"></figure>', true],
    ['<figure class="blog-figure"></figure>', false],
    ['<figure data-blog-diagram-disabled="true"></figure>', false],
    ['<figure title="data-blog-diagram=x"></figure>', false],
    ['<code>&lt;figure data-blog-diagram="x"&gt;</code>', false]
  ]) {
    assert.equal(hasArticleDiagram(html), expected, html);
  }
});

test("keeps article HTML server-rendered and diagram code behind a second lazy boundary", () => {
  const content = readFileSync("src/components/article/BlogContent.tsx", "utf8");
  const enhancer = readFileSync(
    "src/components/article/ArticleEnhancers.tsx",
    "utf8"
  );
  const blogPage = readFileSync(
    "src/app/[locale]/(site)/blog/[category]/[slug]/page.tsx",
    "utf8"
  );
  const notesPage = readFileSync(
    "src/app/[locale]/(site)/notes/[slug]/page.tsx",
    "utf8"
  );

  assert.doesNotMatch(content, /^["']use client["']/m);
  assert.match(content, /localizeArticleHtmlLinks\(html, locale\)/);
  assert.match(content, /const diagram = hasArticleDiagram\(localizedHtml\)/);
  assert.match(
    content,
    /\(pictures \|\| code \|\| diagram \|\| steps\) && \(\s*<ArticleEnhancers locale=\{locale\} pictures=\{pictures\} code=\{code\} diagram=\{diagram\} steps=\{steps\} \/>/
  );
  assert.match(enhancer, /^["']use client["']/m);
  assert.match(
    enhancer,
    /import \{ usePathname \} from ["']next\/navigation["']/
  );
  assert.match(enhancer, /const pathname = usePathname\(\)/);
  assert.match(enhancer, /\}, \[locale, pathname, pictures, code, diagram, steps\]\)/);
  assert.match(
    blogPage,
    /<BlogContent html=\{outline\.html\} locale=\{locale\} \/>/
  );
  assert.match(blogPage, /const outline = buildArticleOutline\(post\.html\)/);
  assert.match(blogPage, /<ArticleFaq\s[^>]*faqs=\{post\.faqs\}/);
  assert.match(readArticleSource("blog"), /__html:\s*localizeArticleHtmlLinks\(f\.a, locale\)/);
  assert.match(
    notesPage,
    /<BlogContent html=\{outline\.html\} locale=\{locale\} \/>/
  );
  assert.match(notesPage, /const outline = buildArticleOutline\(note\.html\)/);
  assert.match(notesPage, /<ArticleFaq\s[^>]*faqs=\{note\.faqs\}/);
  assert.match(readArticleSource("notes"), /__html:\s*localizeArticleHtmlLinks\(f\.a, locale\)/);
  for (const surface of ["blog", "notes"]) {
    assert.doesNotMatch(readArticleSource(surface), /^["']use client["']/m, surface);
  }
});

test("extracts external links from the references section as citations", () => {
  const html = [
    '<p>Intro <a href="https://example.com/inline">inline</a>.</p>',
    '<h2 id="nguon-tham-khao">Nguồn tham khảo</h2>',
    "<ul>",
    '<li>Tasco. <a href="https://www.tasco.com.vn/post/a" target="_blank"><em>Tasco &amp; Bonbon</em></a>.</li>',
    "<li>Local <a href=\"/notes/other\">note</a>.</li>",
    '<li>Again <a href="https://www.tasco.com.vn/post/a">duplicate</a>.</li>',
    '<li>VIR <a href="https://vir.com.vn/b">GenAI Fund backs Bonbon</a>.</li>',
    "</ul>",
    '<h2 id="after">After</h2>',
    '<p><a href="https://example.com/after">after</a></p>'
  ].join("\n");

  assert.deepEqual(extractArticleReferenceCitations(html), [
    { name: "Tasco & Bonbon", url: "https://www.tasco.com.vn/post/a" },
    { name: "GenAI Fund backs Bonbon", url: "https://vir.com.vn/b" }
  ]);
});

test("returns no citations when an article has no references section", () => {
  assert.deepEqual(
    extractArticleReferenceCitations(
      '<h2 id="intro">Intro</h2><p><a href="https://example.com">x</a></p>'
    ),
    []
  );
});

test("notes pages publish reference citations in article JSON-LD", () => {
  const notesPage = readFileSync(
    "src/app/[locale]/(site)/notes/[slug]/page.tsx",
    "utf8"
  );
  assert.match(notesPage, /extractArticleReferenceCitations\(note\.html\)/);
  assert.match(notesPage, /citation:/);
});
