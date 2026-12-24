import assert from "node:assert/strict";
import test from "node:test";
import { LOCALES } from "../scripts/lib/site-routes.mjs";
import { LOCALES as PROFILE_VOICE_LOCALES } from "../scripts/verify-profile-voice.mjs";
import { SEO_OG_LOCALES } from "../scripts/verify-static-artifact.mjs";
import { routing } from "../src/i18n/routing.ts";

test("script locale lists follow the app routing", () => {
  assert.deepEqual(LOCALES, [...routing.locales]);
  assert.deepEqual([...SEO_OG_LOCALES.keys()], [...LOCALES]);
  assert.deepEqual([...PROFILE_VOICE_LOCALES].sort(), [...LOCALES].sort());
});
