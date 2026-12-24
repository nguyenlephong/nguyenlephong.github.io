import assert from "node:assert/strict";
import test from "node:test";
import "./helpers/project-modules.mjs";

const { getStudioStaticContent, getStudioStaticModule, getStudioStaticModuleHref } = await import(
  new URL("../src/app/[locale]/(site)/studio/studio-static-content.ts", import.meta.url)
);

// MEP-54: each public module is its own crawlable page; there are no query-string routes any more.
test("Studio module slugs map to their pages and back", () => {
  const hrefs = getStudioStaticContent("en").modules.map((module) => getStudioStaticModuleHref("en", module));
  assert.deepEqual(hrefs, ["/en/studio/checklists", "/en/studio/system-maps", "/en/studio/ai-setup"]);
  assert.equal(getStudioStaticModuleHref("vi", { slug: "checklists" }), "/vi/studio/checklists");
  assert.equal(getStudioStaticModuleHref("fr", { slug: "ai-setup" }), "/fr/studio/ai-setup");

  assert.equal(getStudioStaticModule("en", "checklists")?.id, "delivery-checklists");
  assert.equal(getStudioStaticModule("vi", "system-maps")?.id, "flow-react-flow-system-blueprint");
  assert.equal(getStudioStaticModule("ja", "ai-setup")?.id, "ai-agent-setup");
  for (const removed of ["ai-skills", "welcome", "flow-incident-response", "unknown"]) {
    assert.equal(getStudioStaticModule("en", removed), undefined, removed);
  }
});
