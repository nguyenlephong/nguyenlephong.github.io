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

test("every proof card exists in every proof locale and sits on a real bullet", async () => {
  const { PROOF_BULLETS, PROOF_LOCALES } = await loadTs("src/components/cv/proof/proof-keys.ts");
  const cards = JSON.parse(await readFile("src/components/cv/proof/proof-cards.json", "utf8"));
  const en = JSON.parse(await readFile("messages/en.json", "utf8"));
  const keys = new Set(Object.values(PROOF_BULLETS));
  for (const locale of PROOF_LOCALES) {
    assert.deepEqual(Object.keys(cards[locale].cards).sort(), [...keys].sort(), locale);
    for (const card of Object.values(cards[locale].cards)) {
      for (const field of ["result", "window", "measured", "source"]) assert.ok(card[field], `${locale}: ${field}`);
      assert.doesNotMatch(JSON.stringify(card), EM_DASH);
    }
  }
  for (const bullet of Object.keys(PROOF_BULLETS)) {
    const [role, index] = bullet.split(".");
    assert.ok(en.Experience.roles[role]?.contributions?.[index], `${bullet} is not a bullet`);
  }
});

test("the FAQ is written in English and Vietnamese with the same questions", async () => {
  const { faq } = await loadTs("src/content/faq.ts");
  const locales = Object.keys(faq);
  if (locales.length === 0) return;
  assert.deepEqual(locales.sort(), ["en", "vi"]);
  assert.equal(faq.en.items.length, faq.vi.items.length);
  assert.doesNotMatch(JSON.stringify(faq), EM_DASH);
});
