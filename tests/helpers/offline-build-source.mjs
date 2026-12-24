import { readFileSync } from "node:fs";

export function readOfflineBuildSource() {
  return [
    "scripts/postbuild-offline.mjs",
    "scripts/lib/document-assets.mjs",
    "scripts/lib/service-worker-source.mjs",
  ]
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
}
