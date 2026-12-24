import { strict as assert } from "node:assert";
import test from "node:test";
import "./helpers/project-modules.mjs";

const { buildNotesTopicHref } = await import("../src/lib/notes/urls.ts");

test("uses static hubs for curated topics and keeps thin topics as filters", () => {
  assert.equal(buildNotesTopicHref("goc-nhin"), "/notes/topics/goc-nhin");
  assert.equal(buildNotesTopicHref("mua-xe"), "/notes?topic=mua-xe");
});
