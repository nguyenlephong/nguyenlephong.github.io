// Pure layout for the blog constellation: one star per article, one loose cluster per category.
// No Math.random: every position derives from the slug, so server and client render the same SVG.

/** [slug, category, readingMinutes, title], a tuple because 200+ of them travel in the page payload. */
export type StarTuple = readonly [
  slug: string,
  category: string,
  minutes: number,
  title: string
];

export interface StarPoint {
  slug: string;
  category: string;
  title: string;
  x: number;
  y: number;
  r: number;
  /** 0 at the cluster centre, 1 at its rim; the ignite stagger runs on this. */
  rim: number;
  /** Parallax layer: 0 is the far one that moves least, 2 the near one. */
  depth: Depth;
  /** Slugs of the nearest stars of the same category, closest first; hover draws lines to them. */
  near: string[];
}

export type Depth = 0 | 1 | 2;

export interface DustPoint {
  x: number;
  y: number;
  r: number;
  o: number;
}

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ClusterPoint {
  category: string;
  cx: number;
  cy: number;
  radius: number;
}

// Wide and short: the map spans the content column on desktop instead of sitting in a box in the middle.
export const VIEW = { w: 1200, h: 440 } as const;

const GOLDEN_ANGLE = 2.399963;
const MAX_RADIUS = 85;
const MAX_MINUTES = 20;
const NEAR_COUNT = 3;
const TITLE_CHARS = 26;

export const DUST_COUNT = 120;
/** How many stars of a zoomed cluster show their title. */
export const TITLE_COUNT = 12;

const round = (n: number): number => Math.round(n * 10) / 10;

/** FNV-1a, folded to [0, 1). */
export function unitHash(text: string, salt = ""): number {
  let h = 0x811c9dc5;
  for (const ch of `${salt}${text}`) {
    h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 0x01000193);
  }
  return (h >>> 0) / 0x100000000;
}

/** Cluster centres sit on an ellipse around the middle, the first one at 12 o'clock. */
function clusterCentre(
  index: number,
  count: number
): { cx: number; cy: number } {
  if (count === 1) return { cx: VIEW.w / 2, cy: VIEW.h / 2 };
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  return {
    cx: VIEW.w / 2 + 430 * Math.cos(angle),
    cy: VIEW.h / 2 + 115 * Math.sin(angle)
  };
}

type Placed = Omit<StarPoint, "near">;

function nearestSlugs(star: Placed, group: readonly Placed[]): string[] {
  return group
    .filter((other) => other !== star)
    .map((other) => ({
      slug: other.slug,
      d: (other.x - star.x) ** 2 + (other.y - star.y) ** 2
    }))
    .sort((a, b) => a.d - b.d || a.slug.localeCompare(b.slug))
    .slice(0, NEAR_COUNT)
    .map((other) => other.slug);
}

export function layoutConstellation(
  stars: readonly StarTuple[],
  categories: readonly string[]
): { points: StarPoint[]; clusters: ClusterPoint[] } {
  const points: StarPoint[] = [];
  const clusters: ClusterPoint[] = [];

  categories.forEach((category, index) => {
    // Sorted by slug so the spiral does not depend on the order the posts arrive in.
    const members = stars
      .filter((s) => s[1] === category)
      .sort((a, b) => a[0].localeCompare(b[0]));
    if (members.length === 0) return;
    const { cx, cy } = clusterCentre(index, categories.length);
    const radius = Math.min(MAX_RADIUS, 14 + Math.sqrt(members.length) * 10);
    clusters.push({
      category,
      cx: round(cx),
      cy: round(cy),
      radius: round(radius)
    });

    const placed: Placed[] = [];
    members.forEach(([slug, , minutes, title], i) => {
      // Phyllotaxis spreads stars evenly; the slug hash nudges each one so it does not read as a sunflower.
      const rim = Math.sqrt((i + 0.5) / members.length);
      const angle = i * GOLDEN_ANGLE + (unitHash(slug, "a") - 0.5) * 0.7;
      const dist = radius * rim + (unitHash(slug, "d") - 0.5) * 8;
      placed.push({
        slug,
        category,
        title,
        x: round(cx + dist * Math.cos(angle)),
        y: round(cy + dist * Math.sin(angle)),
        r: round(2.6 + Math.min(Math.max(minutes, 1), MAX_MINUTES) * 0.28),
        rim: round(rim * 100) / 100,
        depth: Math.min(2, Math.floor(unitHash(slug, "z") * 3)) as Depth
      });
    });
    for (const star of placed) {
      points.push({ ...star, near: nearestSlugs(star, placed) });
    }
  });

  return { points, clusters };
}

/** A faint field of tiny static points behind the stars, for depth. Deterministic, inside the map. */
export function layoutDust(count: number): DustPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    x: round(unitHash(`${i}~x`) * VIEW.w),
    y: round(unitHash(`${i}~y`) * VIEW.h),
    r: round(0.5 + unitHash(`${i}~r`) * 0.9),
    o: Math.round((0.15 + unitHash(`${i}~o`) * 0.35) * 100) / 100
  }));
}

/** The viewBox that frames one cluster with padding, in the map's aspect ratio. */
export function focusBox(cluster: ClusterPoint): ViewBox {
  const h = cluster.radius * 2 + 80;
  const w = (h * VIEW.w) / VIEW.h;
  return {
    x: round(cluster.cx - w / 2),
    y: round(cluster.cy - h / 2),
    w: round(w),
    h: round(h)
  };
}

/** The biggest stars of a category (the longest reads): the ones that show a title when zoomed. */
/**
 * The stars that get a title when their cluster is zoomed: biggest first, skipping any whose label
 * would sit within `minGap` (user units) of an accepted label on the same side of the cluster centre.
 */
export function topStars(
  points: readonly StarPoint[],
  category: string,
  count = TITLE_COUNT,
  labels?: { cx: number; minGap: number }
): StarPoint[] {
  const picked: StarPoint[] = [];
  const sorted = points
    .filter((p) => p.category === category)
    .sort((a, b) => b.r - a.r || a.slug.localeCompare(b.slug));
  for (const star of sorted) {
    if (picked.length >= count) break;
    const side = labels && star.x >= labels.cx;
    const clash =
      labels !== undefined &&
      picked.some((p) => p.x >= labels.cx === side && Math.abs(p.y - star.y) < labels.minGap);
    if (!clash) picked.push(star);
  }
  return picked;
}

export function clipTitle(title: string, max = TITLE_CHARS): string {
  return title.length > max ? `${title.slice(0, max - 1).trimEnd()}…` : title;
}
