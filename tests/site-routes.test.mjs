import assert from "node:assert/strict";
import test from "node:test";
import { LOCALES } from "../scripts/lib/site-routes.mjs";
import { LOCALES as PROFILE_VOICE_LOCALES } from "../scripts/verify-profile-voice.mjs";
import { STUDIO_MODULE_SLUGS } from "../scripts/verify-studio-artifact.mjs";
import { SEO_OG_LOCALES } from "../scripts/lib/artifact-seo.mjs";
import { studioCatalog } from "../src/app/[locale]/(site)/studio/studio-route-catalog.ts";
import { routing } from "../src/i18n/routing.ts";

test("script locale lists follow the app routing", () => {
  assert.deepEqual(LOCALES, [...routing.locales]);
  assert.deepEqual([...SEO_OG_LOCALES.keys()], [...LOCALES]);
  assert.deepEqual([...PROFILE_VOICE_LOCALES].sort(), [...LOCALES].sort());
});

test("the Studio gate checks every module in the catalog", () => {
  assert.deepEqual([...STUDIO_MODULE_SLUGS], studioCatalog.publicModules.map(({ slug }) => slug));
});
