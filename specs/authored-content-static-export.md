# Authored content static export

## What

Generate blog and note article routes only for locales that contain authored
content. A locale switch from an article keeps the article path when that
translation exists; otherwise it opens the translated collection page instead
of constructing a non-canonical article URL.

`ai-ideas-bloom-inside-everyday-work` was Vietnamese only until 2026-12-24, and
its English URL was a `noindex` redirect to the Vietnamese article. It now has
an authored English version, so the exact allowlist for such redirects
(`src/lib/blog/legacy-locale-fallbacks.ts`) is empty. The mechanism stays for a
future locale mistake.

The unused `public/assets/full-bg.svg` asset is removed from the source and
offline manifest policy.

The canonical JSON corpus now lives under the repository-only `content/`
directory. Next.js server modules and build scripts read it from disk and emit
only the public contracts used by readers: static HTML/RSC, generated search
indexes, sitemap entries, and links to share cards.

## Why

The previous route generator emitted every article for every configured locale.
That produced 1,272 fallback pages without authored translations, adding 14,728
files and about 313.6 MiB to the static artifact. These pages were intentionally
absent from the sitemap, so keeping them as successful public URLs increased
deployment cost without adding indexable content.

The compatibility audit found no browser reader for the historical
`/blog-data`, `/notes-data`, or `/thoughts-data` URLs. The only readers are the
filesystem loaders under `src/lib/{blog,notes}`, content/schema tests,
and authoring scripts. Browser search uses the generated
`/search/blog.json` and `/search/notes.json` endpoints. Moving 848 source files
(10,163,237 bytes, 9.692 MiB) out of `public/` removes them from every static
export without changing those public reader contracts.

Share cards and article covers live in the `dom-pub` repository. The site links
them and never deletes them; see "Share cards" in
`docs/technical-specification.md`.

## Acceptance criteria

1. Blog and note static params equal their declared authored locale sets.
2. No untranslated article URL is generated or included in the sitemap.
3. Canonical and `hreflang` metadata continue to include authored variants only.
4. Selecting an authored locale keeps the current article URL.
5. Selecting an unavailable locale opens that locale's blog or notes collection.
6. The existing `locale_change` analytics event remains wired.
7. **Removed.** The build no longer has an image cache.
8. The artifact verifier and pagination/offline checks pass on a production
   export.
9. CI warns at 75% of the rebased 20,000-file/600 MiB budget and fails before
   the artifact can return to its previous size.
10. No raw corpus directory, raw-corpus browser URL, or unpublished article
    metadata/route may be present in `out/`.
11. Generated search JSON, HTML/RSC, sitemap, and article cover URLs remain
    available after the source move.
12. **Removed.** No tool deletes files from `dom-pub`.
13. **Superseded by AC 16.**
14. Blog and Notes slugs are globally unique across published, scheduled, and
    draft canonical entries. Localized indexes may only reuse slugs from their
    own canonical surface, and the build fails before Next.js starts otherwise.
15. A compatibility locale route requires an exact allowlist entry, a published
    authored target, `noindex`, canonical and meta-refresh agreement, no Article
    JSON-LD, and exclusion from sitemap and hreflang output.
16. The cards and cover of a scheduled article are live before its content
    change is merged (`npm run cards:check -- --scheduled` in PR CI).
17. **Removed** with AC 12.

## Non-goals

- Automatically committing or pushing changes to `dom-pub`.
- Deleting media from `dom-pub`.
- Enabling experimental Next.js prefetch or segment-output behavior.
- Changing sitemap coverage for authored content.
