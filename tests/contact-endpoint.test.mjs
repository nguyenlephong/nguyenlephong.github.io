import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const locales = ["en", "vi", "zh", "ja", "ko", "fr"];
const read = (relativePath) => readFile(relativePath, "utf8");

test("contact endpoint tracks email copy and keeps existing contact events", async () => {
  const [contact, analytics, css, globals] = await Promise.all([
    read("src/components/cv/ContactCTA.tsx"),
    read("src/lib/analytics.ts"),
    read("src/components/cv/contact.css"),
    read("src/app/globals.css")
  ]);

  assert.match(analytics, /\| ['"]cv_email_copy['"]/);
  assert.match(contact, /useCopyEmail\(email, ['"]cta['"], \(\) => addressRef\.current\)/);
  assert.match(contact, /href=\{`tel:\+\$\{phone\.replace\(/, "tel: href is E.164 with a leading +");
  assert.match(css, /\.cta-link,\s*\.cta-address\s*\{[^}]*min-height: 44px/);
  assert.match(css, /\.cta-copy::before\s*\{[^}]*inset: -6px 0/);
  assert.match(contact, /aria-live=['"]polite['"]/);
  assert.match(contact, /type=['"]button['"]/);
  assert.match(contact, /href=\{`mailto:\$\{email\}`\}/);
  assert.match(
    contact,
    /track\(\s*['"]cv_contact_click['"],\s*\{\s*channel:\s*['"]email['"],\s*source:\s*['"]cta['"]\s*\}/
  );
  assert.match(contact, /track\(\s*['"]cv_resume_download['"],\s*\{\s*source:\s*['"]cta['"]\s*\}/);
  assert.match(
    contact,
    /track\(\s*['"]cv_social_click['"],\s*\{\s*platform:\s*['"]linkedin['"],\s*source:\s*['"]cta['"]\s*\}/
  );
  assert.doesNotMatch(contact, /eyebrow/);
  assert.doesNotMatch(css, /cta-eyebrow|cta-inner|36px 36px/);
  assert.match(
    globals,
    /prefers-reduced-motion: reduce\)[\s\S]*?\*::after \{[^}]*animation-duration: 0ms !important;[^}]*transition-duration: 0ms !important/,
    "one global rule stills every transition, the contact block included"
  );
});

test("contact copy exists in every locale without eyebrow, urgency, or a reply promise", async () => {
  const keys = [
    "title",
    "openToLabel",
    "openTo",
    "whereLabel",
    "where",
    "emailLabel",
    "copyEmail",
    "copied",
    "copiedStatus",
    "copyFailed",
    "phoneLabel",
    "linksLabel",
    "linkedin",
    "github",
    "resumePdf"
  ];
  for (const locale of locales) {
    const cta = JSON.parse(await read(`messages/${locale}.json`)).CTA;
    assert.equal(cta.eyebrow, undefined, locale);
    for (const key of keys) assert.ok(cta[key]?.trim(), `${locale} CTA.${key}`);
    assert.match(cta.where, /UTC\+7/, locale);
    assert.match(cta.openTo, /Engineering Manager/, locale);
  }
  const vi = JSON.parse(await read("messages/vi.json")).CTA;
  assert.doesNotMatch(JSON.stringify(vi), /\bngay\b/i);
  const en = JSON.parse(await read("messages/en.json")).CTA;
  assert.doesNotMatch(JSON.stringify(en), /within|reply|available from|amazing/i);
});
