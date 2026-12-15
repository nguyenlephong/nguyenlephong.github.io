import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function load() {
  const source = await readFile("src/components/notes/start-line-rotation.ts", "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}

const slugs = ["a", "b", "c"];

test("a first visit keeps the page's own line and remembers it", async () => {
  const { pickVisitLine } = await load();
  assert.deepEqual(pickVisitLine(slugs, [], "a"), { slug: "a", seen: ["a"] });
});

test("a returning reader gets a line they have not seen", async () => {
  const { pickVisitLine } = await load();
  assert.deepEqual(pickVisitLine(slugs, ["a"], "a", () => 0), { slug: "b", seen: ["a", "b"] });
  assert.deepEqual(pickVisitLine(slugs, ["a", "b"], "a", () => 0.99), { slug: "c", seen: ["a", "b", "c"] });
});

test("after a full round the deck starts over without repeating the last line", async () => {
  const { pickVisitLine } = await load();
  for (const r of [0, 0.5, 0.99]) {
    const pick = pickVisitLine(slugs, ["a", "b", "c"], "a", () => r);
    assert.notEqual(pick.slug, "c");
    assert.deepEqual(pick.seen, [pick.slug]);
  }
});

test("stored data that is not a map of slug lists reads as empty", async () => {
  const { parseSeen } = await load();
  assert.deepEqual(parseSeen(null), {});
  assert.deepEqual(parseSeen("not json"), {});
  assert.deepEqual(parseSeen("[1,2]"), {});
  assert.deepEqual(parseSeen('{"vi":["a",3],"en":"x"}'), { vi: ["a"], en: [] });
});
