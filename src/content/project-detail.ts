/**
 * Project detail (context, stories, the smaller entries' proof lines) is on hold until the
 * figures are clearer: the copy stays in messages and shows only under `next dev` for review.
 */
export const SHOW_PROJECT_DETAIL = process.env.NODE_ENV === "development";

/** Message keys under `Projects.<project>` that a published page must not carry while on hold. */
export const PROJECT_DETAIL_KEYS = ["context", "stories", "decisions", "outcome", "proof"];
