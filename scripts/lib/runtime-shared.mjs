// Runtime boundary gate: what every browser check shares.
import { promises as fs } from "node:fs";
import path from "node:path";

export const OUT_DIR = path.join(process.cwd(), "out");

export async function installExternalRuntimeStubs(
  context,
  { stubGalleryImages = false } = {}
) {
  const galleryImageBody = stubGalleryImages
    ? await fs.readFile(path.join(OUT_DIR, "opengraph-image.png"))
    : null;
  await context.route(/^https:\/\//, async (route) => {
    const url = new URL(route.request().url());
    if (
      galleryImageBody &&
      url.pathname.startsWith("/dom-pub/icdn/")
    ) {
      await route.fulfill({
        body: galleryImageBody,
        contentType: "image/png",
        status: 200
      });
      return;
    }
    if (url.hostname === "www.googletagmanager.com") {
      await route.fulfill({
        body: "window.__googleTagRuntimeLoaded=true;",
        contentType: "text/javascript; charset=utf-8",
        status: 200
      });
      return;
    }
    if (url.hostname === "pagead2.googlesyndication.com") {
      await route.fulfill({
        body: "window.adsbygoogle=[];window.__adsenseRuntimeLoaded=true;",
        contentType: "text/javascript; charset=utf-8",
        status: 200
      });
      return;
    }
    await route.abort();
  });
}

export function localRequestPath(url, origin) {
  const parsed = new URL(url);
  if (parsed.origin !== origin) return null;
  return decodeURIComponent(parsed.pathname).replace(/^\/+/, "");
}
