import assert from "node:assert/strict";
import test from "node:test";
import { findMentions, linkedSlugs } from "../src/lib/content/mention-text.ts";

const link = (slug, text) => `<a href="/blog/culture/${slug}">${text}</a>`;

test("a mention is the one sentence around the link, as plain text", () => {
  const html = `<p>First one. Many teams, e.g. ours &amp; theirs, <b>open</b> with ${link("a", "a <em>rule</em>")} on the wall. Next one.</p>`;
  assert.deepEqual(findMentions(html).get("a"), {
    before: "Many teams, e.g. ours & theirs, open with ",
    link: "a rule",
    after: " on the wall."
  });
});

test("neighbouring blocks stay out, long sides are cut between words, and only the first mention counts", () => {
  const long = "word ".repeat(60);
  const html = `<h2>Title</h2><p>${long}${link("a", "here")} ${long}</p><p>Another sentence that mentions ${link("a", "it again")}.</p>`;
  const { before, link: text, after } = findMentions(html).get("a");
  assert.equal(text, "here");
  assert.match(before, /^… word (word )+$/);
  assert.match(after, /^( word)+ …$/);
  assert.ok(before.length < 120 && after.length < 120);
});

test("bare lists of links and links outside the articles say nothing", () => {
  const html = `<ul><li>${link("a", "A long title of an article")}</li></ul><p>All of this is on <a href="/en/blog/culture">the culture page</a> today.</p>`;
  assert.equal(findMentions(html).size, 0);
  assert.deepEqual(linkedSlugs(html), ["a"]);
  assert.equal(findMentions(`<p>We wrote more about it in <a href="/vi/notes/b#part">this note</a>.</p>`).size, 1);
});
