import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function load() {
  const source = await readFile("src/components/most-read/most-read.ts", "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}

test("most read joins top counters with the locale index, in view order", async () => {
  const { pickMostRead } = await load();
  const top = [
    { id: "architecture__outbox", views: 900 },
    { id: "notes__a", views: 800 },
    { id: "ai__gone", views: 700 },
    { id: "culture__politics", views: 500 },
    { id: "notes__b", views: 400 },
    { id: "architecture__observability", views: 300 }
  ];
  const blog = [
    { slug: "observability", category: "architecture", title: "Obs", readingMinutes: 14 },
    { slug: "outbox", category: "architecture", title: "Outbox", readingMinutes: 7 },
    { slug: "politics", category: "culture", title: "Politics", readingMinutes: 5 }
  ];
  assert.deepEqual(
    pickMostRead(top, blog, "blog", "vi").map((i) => [i.href, i.views]),
    [["/vi/blog/architecture/outbox", 900], ["/vi/blog/culture/politics", 500], ["/vi/blog/architecture/observability", 300]],
    "notes and unpublished ids drop out, order follows views"
  );
  const notes = [{ slug: "a", title: "A", readingMinutes: 3 }, { slug: "b", title: "B", readingMinutes: 4 }];
  assert.deepEqual(pickMostRead(top, notes, "notes", "en"), [], "too few to be worth a list");
  assert.equal(pickMostRead(top, blog, "blog", "en", 2).length, 2, "capped");
});
