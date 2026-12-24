#!/usr/bin/env node

import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  findEngagementProviderChunks,
  verifyArchiveLoadingBoundaries,
  verifyRestoredArchiveSearch,
  verifySaveDataArchiveBoundary
} from "./lib/runtime-archive.mjs";
import { verifyContentHubAnalytics } from "./lib/runtime-content-hubs.mjs";
import { verifyPageBackNavigationBoundaries } from "./lib/runtime-page-back.mjs";
import {
  findDiagramViewerChunks,
  verifyOptionalDiagramBoundary,
  verifyPersistedReadingFont,
  verifyReaderControls,
  verifyReaderPathnameRemount
} from "./lib/runtime-reader.mjs";
import { verifyVisitorActions } from "./lib/runtime-visitor.mjs";
import {
  verifyGalleryLcpCandidate,
  verifyPublicCssRuntime
} from "./lib/runtime-rendering.mjs";
import { verifyPageState } from "./lib/runtime-page-state.mjs";
import { verifySectionLinks } from "./lib/runtime-section-links.mjs";
import { OUT_DIR } from "./lib/runtime-shared.mjs";
import { verifyPublicToStudioBoundary } from "./lib/runtime-studio-navigation.mjs";
import { contentTypeFor, resolveFile } from "./verify-offline.mjs";

export { deriveArchiveSearchQuery } from "./lib/runtime-archive.mjs";
export { rscDestinationFromPath } from "./lib/runtime-page-back.mjs";

const HOST = "127.0.0.1";
const REQUESTED_PORT = Number(process.env.RUNTIME_BOUNDARY_VERIFY_PORT ?? "0");

async function startStaticServer() {
  const server = createServer(async (request, response) => {
    const method = request.method ?? "GET";
    if (method !== "GET" && method !== "HEAD") {
      response.writeHead(405);
      response.end();
      return;
    }

    const filePath = await resolveFile(request.url ?? "/", OUT_DIR);
    if (!filePath) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not Found");
      return;
    }

    const body = await fs.readFile(filePath);
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Length": String(body.byteLength),
      "Content-Type": contentTypeFor(filePath)
    });
    response.end(method === "HEAD" ? undefined : body);
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(REQUESTED_PORT, HOST, resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address === "object");
  return { server, origin: `http://${HOST}:${address.port}` };
}

async function closeServer(server) {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve(undefined)));
  });
}

async function main() {
  await fs.access(OUT_DIR);
  const providerChunks = await findEngagementProviderChunks();
  const diagramChunks = await findDiagramViewerChunks();
  const { chromium } = await import("playwright");
  const { server, origin } = await startStaticServer();
  const browser = await chromium.launch({ headless: true });
  try {
    const publicToStudio = await verifyPublicToStudioBoundary(browser, origin);
    const publicCss = await verifyPublicCssRuntime(browser, origin);
    const galleryLcpCandidate = await verifyGalleryLcpCandidate(
      browser,
      origin
    );
    const pageBackNavigation = await verifyPageBackNavigationBoundaries(
      browser,
      origin
    );
    const sectionLinks = await verifySectionLinks(browser, origin);
    const pageState = await verifyPageState(browser, origin);
    const persistedReadingFont = await verifyPersistedReadingFont(browser, origin);
    const readerRemount = await verifyReaderPathnameRemount(browser, origin);
    const readerControls = await verifyReaderControls(browser, origin);
    const visitorActions = await verifyVisitorActions(browser, origin);
    const optionalDiagram = await verifyOptionalDiagramBoundary(
      browser,
      origin,
      diagramChunks
    );
    const contentHubAnalytics = await verifyContentHubAnalytics(browser, origin);
    const archiveLoading = await verifyArchiveLoadingBoundaries(
      browser,
      origin,
      providerChunks
    );
    const restoredArchiveSearch = await verifyRestoredArchiveSearch(
      browser,
      origin,
      providerChunks
    );
    const saveDataArchive = await verifySaveDataArchiveBoundary(
      browser,
      origin,
      providerChunks
    );
    console.log(
      JSON.stringify(
        {
          status: "ok",
          publicToStudio,
          publicCss,
          galleryLcpCandidate,
          pageBackNavigation,
          sectionLinks,
          pageState,
          persistedReadingFont,
          readerRemount,
          readerControls,
          visitorActions,
          optionalDiagram,
          contentHubAnalytics,
          archiveLoading,
          restoredArchiveSearch,
          saveDataArchive
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
    await closeServer(server);
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error("[verify-runtime-boundaries] failed:", error);
    process.exit(1);
  });
}
