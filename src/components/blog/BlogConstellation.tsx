"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent
} from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { loadGsap, MOTION_OK, whenIdle } from "@/components/motion/loadGsap";
import { track } from "@/lib/analytics";
import type { BlogAccent } from "@/lib/blog/types";
import { ignite, initMap, type ConstellationApi } from "./constellationMotion";
import {
  clipTitle,
  DUST_COUNT,
  focusBox,
  layoutConstellation,
  layoutDust,
  topStars,
  VIEW,
  type StarPoint,
  type StarTuple,
  type ViewBox
} from "./constellationLayout";

interface ConstellationCategory {
  slug: string;
  title: string;
  accent: BlogAccent;
}

interface BlogConstellationProps {
  stars: readonly StarTuple[];
  categories: readonly ConstellationCategory[];
  /** Slugs that match the reader's search/filter, or null while nothing is being searched. */
  active: ReadonlySet<string> | null;
}

const FULL_VIEW: ViewBox = { x: 0, y: 0, w: VIEW.w, h: VIEW.h };
const DEPTHS = [0, 1, 2] as const;

const pct = (n: number, of: number): string =>
  `${Math.round((n / of) * 1000) / 10}%`;

const isPlainLeftClick = (e: ReactMouseEvent): boolean =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

// Every article as a star, grouped by category. It only decorates the list below (which carries every
// link), so it is hidden from assistive tech and its links stay out of the tab order.
// The server HTML is the finished map; GSAP (constellationMotion.ts) adds ignite, parallax, hover lines,
// cluster zoom and the warp exit on top of it, only when motion is allowed.
export default function BlogConstellation({
  stars,
  categories,
  active
}: Readonly<BlogConstellationProps>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ConstellationApi | null>(null);
  const router = useRouter();
  const [hover, setHover] = useState<StarPoint | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const { points, clusters } = useMemo(
    () =>
      layoutConstellation(
        stars,
        categories.map((c) => c.slug)
      ),
    [stars, categories]
  );
  const dust = useMemo(() => layoutDust(DUST_COUNT), []);
  const categoryBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c])),
    [categories]
  );
  const accentOf = useCallback(
    (star: StarPoint): string =>
      categoryBySlug.get(star.category)?.accent ?? "ocean",
    [categoryBySlug]
  );
  const zoomCluster = clusters.find((c) => c.category === zoom);
  const view = zoomCluster ? focusBox(zoomCluster) : FULL_VIEW;
  // Labels of the zoomed cluster, thinned so no two on one side share a line.
  const titled = useMemo(() => {
    const cluster = clusters.find((c) => c.category === zoom);
    return cluster
      ? topStars(points, cluster.category, undefined, {
          cx: cluster.cx,
          minGap: (focusBox(cluster).h / 34) * 1.35
        })
      : [];
  }, [points, clusters, zoom]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !window.matchMedia(MOTION_OK).matches) return;
    let cancelled = false;
    let revert = () => {};

    const cancelIdle = whenIdle(async () => {
      const { gsap } = await loadGsap();
      if (cancelled) return;
      const mm = gsap.matchMedia(root);
      mm.add(MOTION_OK, () => {
        ignite(gsap, root);
        const map = initMap(gsap, root, points, accentOf);
        if (!map) return;
        apiRef.current = map.api;
        return () => {
          apiRef.current = null;
          map.dispose();
        };
      });
      revert = () => mm.revert();
    });

    return () => {
      cancelled = true;
      cancelIdle();
      revert();
    };
  }, [points, accentOf]);

  // The camera follows the zoom state; Esc zooms back out.
  useEffect(() => {
    apiRef.current?.zoomTo(zoomCluster ? focusBox(zoomCluster) : null);
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [zoom, zoomCluster]);

  // Zoom only exists once the motion layer is ready (never under reduced motion).
  const requestZoom = (category: string) => {
    if (apiRef.current) setZoom(category);
  };

  const onStarEnter = (star: StarPoint) => {
    setHover(star);
    apiRef.current?.link(star);
  };
  const onStarLeave = () => {
    setHover(null);
    apiRef.current?.unlink();
  };

  const onStarClick = (e: ReactMouseEvent<HTMLAnchorElement>, star: StarPoint) => {
    // Track first: the warp delays the navigation.
    track("blog_card_click", {
      content_surface: "blog",
      content_category: star.category,
      content_slug: star.slug,
      source: "constellation"
    });
    const api = apiRef.current;
    if (!api || e.defaultPrevented || !isPlainLeftClick(e)) return;
    e.preventDefault();
    setHover(null);
    api.warp(star, () => router.push(`/blog/${star.category}/${star.slug}`));
  };

  // Keep the tooltip inside the map: flip it below near the top, and shift it near the side edges.
  // It is placed against the current camera, so it stays on its star while zoomed.
  const hoverX = hover ? ((hover.x - view.x) / view.w) * VIEW.w : 0;
  const hoverY = hover ? ((hover.y - view.y) / view.h) * VIEW.h : 0;
  const tipEdge = hover
    ? hoverX < 200
      ? "start"
      : hoverX > 800
        ? "end"
        : "mid"
    : "mid";
  const titleSize = Math.round((view.h / 34) * 10) / 10;

  return (
    <div
      className="blog-constellation"
      ref={rootRef}
      aria-hidden="true"
      data-zoom={zoom ?? undefined}
    >
      <div className="blog-constellation__map">
        <svg
          className="blog-constellation__svg"
          viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
          focusable="false"
        >
          <g className="blog-constellation__layer">
            <g className="blog-constellation__dust">
              {dust.map((d, i) => (
                <circle key={i} cx={d.x} cy={d.y} r={d.r} fillOpacity={d.o} />
              ))}
            </g>
          </g>
          <g className="blog-constellation__links" />
          {DEPTHS.map((depth) => (
            <g key={depth} className="blog-constellation__layer">
              {points
                .filter((star) => star.depth === depth)
                .map((star) => (
                  <Link
                    key={star.slug}
                    href={`/blog/${star.category}/${star.slug}`}
                    prefetch={false}
                    tabIndex={-1}
                    className={`blog-constellation__star blog-card--${accentOf(star)}`}
                    data-state={
                      active
                        ? active.has(star.slug)
                          ? "on"
                          : "off"
                        : undefined
                    }
                    data-zoomed={zoom === star.category ? "" : undefined}
                    onMouseEnter={() => onStarEnter(star)}
                    onMouseLeave={onStarLeave}
                    onFocus={() => onStarEnter(star)}
                    onBlur={onStarLeave}
                    onClick={(e) => onStarClick(e, star)}
                  >
                    {/* A wider, invisible disc keeps small stars tappable. */}
                    <circle
                      className="blog-constellation__hit"
                      cx={star.x}
                      cy={star.y}
                      r={star.r + 6}
                    />
                    <circle
                      className="blog-constellation__core"
                      cx={star.x}
                      cy={star.y}
                      r={star.r}
                      data-rim={star.rim}
                    />
                  </Link>
                ))}
            </g>
          ))}
          {zoomCluster && (
            <g
              className="blog-constellation__titles"
              style={{ fontSize: `${titleSize}px` }}
            >
              {titled.map((star) => {
                const right = star.x >= zoomCluster.cx;
                const gap = star.r + titleSize * 0.6;
                return (
                  <text
                    key={star.slug}
                    x={star.x + (right ? gap : -gap)}
                    y={star.y}
                    dy="0.32em"
                    textAnchor={right ? "start" : "end"}
                    className={`blog-card--${accentOf(star)}`}
                  >
                    {clipTitle(star.title)}
                  </text>
                );
              })}
            </g>
          )}
          <g className="blog-constellation__warp" />
        </svg>

        {clusters.map((cluster) => {
          const category = categoryBySlug.get(cluster.category);
          return (
            <button
              key={cluster.category}
              type="button"
              tabIndex={-1}
              className={`blog-constellation__label blog-card--${category?.accent ?? "ocean"}`}
              style={{
                left: pct(cluster.cx, VIEW.w),
                top: pct(cluster.cy + cluster.radius + 10, VIEW.h)
              }}
              onClick={() => requestZoom(cluster.category)}
            >
              {category?.title ?? cluster.category}
            </button>
          );
        })}

        {zoomCluster && (
          <button
            type="button"
            tabIndex={-1}
            className={`blog-constellation__back blog-card--${categoryBySlug.get(zoomCluster.category)?.accent ?? "ocean"}`}
            onClick={() => setZoom(null)}
          >
            {categoryBySlug.get(zoomCluster.category)?.title}
            <svg viewBox="0 0 12 12" width="10" height="10" focusable="false">
              <path
                d="M2 2l8 8M10 2l-8 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}

        {hover && (
          <span
            className="blog-constellation__tip"
            data-edge={tipEdge}
            data-flip={hoverY < 90 ? "" : undefined}
            style={{
              left: pct(hover.x - view.x, view.w),
              top: pct(hover.y - view.y, view.h)
            }}
          >
            {hover.title}
          </span>
        )}
      </div>
    </div>
  );
}
