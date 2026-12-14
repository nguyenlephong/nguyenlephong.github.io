import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

// "One line to start" on /notes quotes the author's own sentences. A quote must stay word for word
// what its note says, so an edit to a note that drops the sentence fails here instead of misquoting.

const POSTS = { en: "content/notes-data/posts", vi: "content/notes-data/vi/posts" };

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", ndash: "–", mdash: "—" };

function plainText(html) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/g, (match, name) => ENTITIES[name] ?? match)
    .replace(/\s+/g, " ");
}

test("every start line is a verbatim sentence of a published note", async () => {
  const lines = JSON.parse(await readFile("src/content/notes-start-lines.json", "utf8"));
  for (const [locale, dir] of Object.entries(POSTS)) {
    const list = lines[locale];
    assert.ok(Array.isArray(list) && list.length >= 8, `${locale} has enough lines to shuffle`);
    assert.equal(new Set(list.map((line) => line.slug)).size, list.length, `${locale}: one line per note`);
    for (const { slug, text } of list) {
      assert.ok(text.length >= 40 && text.length <= 180, `${locale}/${slug}: fits the quote block`);
      assert.doesNotMatch(text, /—|--/, `${locale}/${slug}: no em dash`);
      const note = JSON.parse(await readFile(`${dir}/${slug}.json`, "utf8"));
      assert.ok(plainText(note.html).includes(text), `${locale}/${slug}: the note still says this line`);
    }
  }
});
