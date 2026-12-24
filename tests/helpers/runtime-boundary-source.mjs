import { readFileSync } from "node:fs";

export function readRuntimeBoundarySource() {
  return [
    "scripts/verify-runtime-boundaries.mjs",
    "scripts/lib/runtime-shared.mjs",
    "scripts/lib/runtime-archive.mjs",
    "scripts/lib/runtime-content-hubs.mjs",
    "scripts/lib/runtime-page-back.mjs",
    "scripts/lib/runtime-reader.mjs",
    "scripts/lib/runtime-visitor.mjs",
    "scripts/lib/runtime-rendering.mjs",
    "scripts/lib/runtime-section-links.mjs",
    "scripts/lib/runtime-studio-navigation.mjs",
  ]
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
}
