# Static content publication lifecycle

## Context

Blog and note source files can be authored before their release date. Static
export previously treated every indexed entry as public, so five blog posts
dated after the build day were emitted as article routes and leaked into
collections, search indexes, related content, and the sitemap.

## Decision

- One build-wide UTC `CONTENT_BUILD_DATE` controls publication visibility.
  The build wrapper validates an explicit value or resolves the UTC date once,
  then injects that exact value into both the Next build and postbuild child.
- Existing content requires no migration: a missing `status` means published,
  and `date` is its release date.
- `status: "draft"` always prevents publication.
- Optional date-only `publishAt` delays a backdated article. The later of
  `date` and `publishAt` is the effective release boundary, so content can
  never be public before its displayed publication date.
- The same predicate gates collection data, pagination, topic/series context,
  article loading, static params, locale availability, search indexes,
  related content, and sitemap entries.
- Locale indexes and bodies may translate presentation fields, but cannot
  override canonical `date`, `publishAt`, or `status` values.
- GitHub Pages resolves one UTC build date and rebuilds daily so scheduled
  static content becomes public without a source commit. After the build,
  PR CI checks the live share images of released and scheduled articles; Pages
  checks released articles only.
- Sitemap verification uses exact bidirectional parity with exported,
  indexable, self-canonical HTML instead of a fixed URL-count floor. Scheduled
  or draft content therefore cannot be retained merely to satisfy a budget.

The share images of a scheduled article must be live before its content change
is merged, although nothing links them yet. Someone who guesses the address can
see the title early. In return, the daily release build cannot fail because a
picture is missing. The check asks the media host for each file and fails on a
missing file or one that is not a JPEG. No job can write to `dom-pub`, and no
tool deletes files there.

The canonical authored JSON corpus already lives under repository-only
`content/`. It remains a build input, with regression coverage proving raw or
unpublished metadata is absent from the deployed artifact.

## Acceptance criteria

- **AC-CPL-001:** A content item is visible on its effective release date and
  not before it, using one deterministic UTC date for the complete build.
- **AC-CPL-002:** Draft items are absent regardless of `date` or `publishAt`.
- **AC-CPL-003:** Unpublished items have no static route, locale cluster,
  collection/search/related entry, or sitemap location; direct loading returns
  no article.
- **AC-CPL-004:** Existing source files without lifecycle fields retain their
  behavior except that future dates are scheduled rather than exposed early.
- **AC-CPL-005:** Invalid lifecycle values and invalid `CONTENT_BUILD_DATE`
  values fail closed with a clear validation error.
- **AC-CPL-006:** Sitemap entries and exported indexable self-canonical pages
  have exact parity without a fixed minimum URL count.
- **AC-CPL-007:** The Pages workflow runs daily and exports against one resolved
  `CONTENT_BUILD_DATE` before quality, build, and verification steps.
- **AC-CPL-008:** **Superseded by AC-CPL-011.**
- **AC-CPL-009:** Localized indexes and bodies fail closed if they attempt to
  change canonical publication lifecycle fields.
- **AC-CPL-010:** PR CI fails when a share image of a released or scheduled
  article is not live; Pages fails for released articles only.
- **AC-CPL-011:** Future and embargoed entries have no article route or linked
  share image before release, but their images are already live.
- **AC-CPL-012:** Draft entries need no share image.

## Verification

- Unit-test publication, embargo, draft, and invalid-date boundaries.
- Pin a regression build to 2026-07-18 and prove the five posts dated
  2026-07-19 through 2026-07-23 remain in the dynamically derived unpublished
  corpus and are absent from every public consumer.
- Inject valid-but-conflicting locale `date`, `publishAt`, and `status` values
  in both indexes and bodies and prove the loaders reject the override drift.
- Run schema, authored-route, deployment-workflow, and artifact-verifier tests.
- Run type-check, strict lint, and a production static export with
  `CONTENT_BUILD_DATE=2026-07-18`.
