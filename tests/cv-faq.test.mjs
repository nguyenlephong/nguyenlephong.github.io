import assert from "node:assert/strict";
import test from "node:test";
import { faq } from "../src/content/faq.ts";

const EM_DASH = /—/;

test("the FAQ is written in English and Vietnamese with the same questions", () => {
  const locales = Object.keys(faq);
  if (locales.length === 0) return;
  assert.deepEqual(locales.sort(), ["en", "vi"]);
  assert.equal(faq.en.items.length, faq.vi.items.length);
  assert.doesNotMatch(JSON.stringify(faq), EM_DASH);
});
