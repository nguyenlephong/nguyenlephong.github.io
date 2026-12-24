import {
  mediaUrlResolver,
  rewriteOwnedLegacyMediaUrls,
  type MediaUrlResolver,
} from "@/lib/media/url-resolver";
import { addResponsiveImageAttributes } from "@/lib/assets/responsive-images";

type ContentAssetMapping = {
  from: string;
  to: string;
};

const CONTENT_ASSET_MAPPINGS: ContentAssetMapping[] = [
  { from: "/assets/blog/", to: "/blogs/" },
  { from: "/assets/notes/", to: "/notes/" },
  { from: "/assets/photos/", to: "/gallery/photos/" }
];

function splitSuffix(path: string) {
  const index = path.search(/[?#]/);
  if (index === -1) return { pathname: path, suffix: "" };
  return { pathname: path.slice(0, index), suffix: path.slice(index) };
}

function toWebp(path: string): string {
  const { pathname, suffix } = splitSuffix(path);
  const slash = pathname.lastIndexOf("/");
  const dot = pathname.lastIndexOf(".");
  const base =
    dot > slash ? pathname.slice(0, dot) : pathname;

  return `${base}.webp${suffix}`;
}

export function icdnAssetUrl(
  path: string,
  resolver: MediaUrlResolver = mediaUrlResolver,
): string {
  return resolver.resolve(path);
}

function localContentAssetToIcdn(
  path: string,
  resolver: MediaUrlResolver = mediaUrlResolver,
): string {
  if (/^https?:\/\//i.test(path)) return resolver.resolve(path);

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const mapping = CONTENT_ASSET_MAPPINGS.find(({ from }) =>
    normalizedPath.startsWith(from)
  );
  if (!mapping) return path;

  const semanticPath = toWebp(`${mapping.to}${normalizedPath.slice(mapping.from.length)}`);

  return icdnAssetUrl(semanticPath, resolver);
}

function rewriteContentAssetUrls(
  value: string,
  resolver: MediaUrlResolver = mediaUrlResolver,
): string {
  const withMappedLocalAssets = value.replace(
    /(["'(])\/(assets\/(?:blog|notes)\/[^"')\s<>]+)/g,
    (_match, prefix: string, assetPath: string) =>
      `${prefix}${localContentAssetToIcdn(`/${assetPath}`, resolver)}`
  );

  return addResponsiveImageAttributes(
    rewriteOwnedLegacyMediaUrls(withMappedLocalAssets, resolver),
    resolver.baseUrl,
  );
}

/** Rewrites media references in article bodies and every metadata/search field. */
export function rewriteContentAssetValues<T>(
  value: T,
  resolver: MediaUrlResolver = mediaUrlResolver,
): T {
  if (typeof value === "string") {
    return rewriteContentAssetUrls(value, resolver) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => rewriteContentAssetValues(item, resolver)) as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        rewriteContentAssetValues(item, resolver),
      ]),
    ) as T;
  }
  return value;
}
