import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { closestArticles, requestedSlug } from "../src/components/not-found/closest-articles.ts";

const articles = ["blog", "notes"].flatMap((kind) =>
  readdirSync(`content/${kind}-data/posts`)
    .filter((file) => file.endsWith(".json"))
    .map((file) => ({ slug: file.slice(0, -5) }))
);
const best = (pathname) => closestArticles(requestedSlug(pathname) ?? "-", articles)[0]?.slug;

test("a typo, a cut-off link and a moved article still find the article", () => {
  assert.equal(best("/vi/blog/architecture/the-outbox-patern"), "the-outbox-pattern");
  assert.equal(best("/en/blog/architecture/designing-idempotent"), "designing-idempotent-apis");
  assert.equal(best("/blog/culture/the-outbox-pattern.html"), "the-outbox-pattern");
  assert.equal(best("/vi/notes/quy-khan-cap-tu-a-z"), "quy-khan-cap-tu-a-den-z");
});

test("every article is the best match for its own slug", () => {
  for (const { slug } of articles) assert.equal(closestArticles(slug, articles)[0].slug, slug);
});

test("an unrelated address suggests nothing", () => {
  assert.equal(best("/wp-login.php"), undefined);
  assert.equal(best("/en/some-random-page-xyz"), undefined);
  assert.equal(requestedSlug("/vi"), null);
  assert.equal(requestedSlug("/robots.txt/x"), null);
});
