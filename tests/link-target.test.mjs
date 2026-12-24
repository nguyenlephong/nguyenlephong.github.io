import assert from "node:assert/strict";
import test from "node:test";
import { linkTarget } from "../src/components/analytics/link-target.ts";

const target = (href) => linkTarget(new URL(href, "https://example.test"));

test("a link's address names the article it leads to", () => {
  assert.deepEqual(target("/vi/blog/architecture/the-outbox-pattern"), { category: "architecture", slug: "the-outbox-pattern" });
  assert.deepEqual(target("/en/notes/salary-is-seed-capital"), { category: "notes", slug: "salary-is-seed-capital" });
  assert.deepEqual(target("/en/paths#first-job"), { category: null, slug: "first-job" });
  assert.deepEqual(target("/en/paths"), { category: null, slug: "paths" });
  assert.deepEqual(target("/"), { category: null, slug: null });
});
