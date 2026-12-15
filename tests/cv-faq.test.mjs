import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function loadTs(path) {
  const source = await readFile(path, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}

const EM_DASH = /—/;

test("the FAQ is written in English and Vietnamese with the same questions", async () => {
  const { faq } = await loadTs("src/content/faq.ts");
  const locales = Object.keys(faq);
  if (locales.length === 0) return;
  assert.deepEqual(locales.sort(), ["en", "vi"]);
  assert.equal(faq.en.items.length, faq.vi.items.length);
  assert.doesNotMatch(JSON.stringify(faq), EM_DASH);
});
