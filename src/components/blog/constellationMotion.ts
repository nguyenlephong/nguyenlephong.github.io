// The blog constellation's motion, in plain functions the map island calls once GSAP is loaded:
// ignite, cursor parallax, hover constellation lines, cluster zoom and the warp exit.
// Everything here only runs under MOTION_OK; the server HTML is already the finished, still map.
import { VIEW, type StarPoint, type ViewBox } from "./constellationLayout";

type Gsap = typeof import("gsap").gsap;

const SVG_NS = "http://www.w3.org/2000/svg";
const FULL: ViewBox = { x: 0, y: 0, w: VIEW.w, h: VIEW.h };
const IGNITE_SPREAD = 0.7;
const IGNITE_STAR = 0.5;
const WARP_SECONDS = 0.6;
const WARP_RESTORE_MS = 2500;
/** Layers in DOM order: the dust field, then depth 0 (far), 1, 2 (near). Units are SVG user units. */
const PARALLAX_AMOUNT = [4, 7, 14, 22] as const;
const POINTER_FINE = "(hover: hover) and (pointer: fine)";

export interface ConstellationApi {
  /** Frame a cluster, or null to zoom back out. */
  zoomTo: (box: ViewBox | null) => void;
  /** Draw lines from a star to its nearest neighbours of the same category. */
  link: (star: StarPoint) => void;
  unlink: () => void;
  /** Stretch the whole map away from the star, then call `done`. */
  warp: (star: StarPoint, done: () => void) => void;
}

const boxString = (b: ViewBox): string => `${b.x} ${b.y} ${b.w} ${b.h}`;

const svgEl = <K extends "line" | "circle">(
  tag: K,
  className: string
): SVGElementTagNameMap[K] => {
  const el = document.createElementNS(SVG_NS, tag);
  el.setAttribute("class", className);
  return el;
};

/** Centre first, rim last. clearProps hands the transform back to the CSS hover growth. */
export function ignite(gsap: Gsap, root: HTMLElement): void {
  const cores = gsap.utils.toArray<SVGCircleElement>(
    ".blog-constellation__core",
    root
  );
  gsap.from(cores, {
    scale: 0,
    opacity: 0,
    transformOrigin: "50% 50%",
    duration: IGNITE_STAR,
    ease: "back.out(2)",
    delay: (_index: number, el: SVGCircleElement) =>
      Number(el.dataset["rim"] ?? 0) * IGNITE_SPREAD,
    clearProps: "transform,opacity",
    scrollTrigger: { trigger: root, start: "top 90%", once: true }
  });
}

/**
 * Builds the map's interactive motion. Returns null when the markup is not what it expects.
 * Tweens made from event handlers are not caught by gsap.matchMedia, so `dispose` kills them by hand.
 */
export function initMap(
  gsap: Gsap,
  root: HTMLElement,
  points: readonly StarPoint[],
  /** The BlogAccent name of a star's category, used as the `blog-card--<accent>` class. */
  accentOf: (star: StarPoint) => string
): { api: ConstellationApi; dispose: () => void } | null {
  const svg = root.querySelector<SVGSVGElement>("svg");
  const linkLayer = root.querySelector<SVGGElement>(".blog-constellation__links");
  const warpLayer = root.querySelector<SVGGElement>(".blog-constellation__warp");
  const layers = gsap.utils.toArray<SVGGElement>(
    ".blog-constellation__layer",
    root
  );
  if (!svg || !linkLayer || !warpLayer || layers.length !== PARALLAX_AMOUNT.length) {
    return null;
  }
  const bySlug = new Map(points.map((p) => [p.slug, p]));
  const view = { ...FULL };
  const paintView = () => svg.setAttribute("viewBox", boxString(view));

  // Depth layers: the far one moves least. Off while zoomed so titles and lines stay on their stars.
  let parallaxOn = true;
  const quick = layers.map((layer) => ({
    x: gsap.quickTo(layer, "x", { duration: 0.7, ease: "power3" }),
    y: gsap.quickTo(layer, "y", { duration: 0.7, ease: "power3" })
  }));
  const shift = (nx: number, ny: number) => {
    const zoom = parallaxOn ? view.w / VIEW.w : 0;
    quick.forEach((q, i) => {
      const amount = (PARALLAX_AMOUNT[i] ?? 0) * zoom;
      q.x(-nx * amount);
      q.y(-ny * amount);
    });
  };
  const onMove = (e: PointerEvent) => {
    const box = svg.getBoundingClientRect();
    const clamp = (n: number) => Math.max(-1, Math.min(1, n));
    shift(
      clamp(((e.clientX - box.left) / box.width - 0.5) * 2),
      clamp(((e.clientY - box.top) / box.height - 0.5) * 2)
    );
  };
  const onLeave = () => shift(0, 0);
  const finePointer = window.matchMedia(POINTER_FINE).matches;
  if (finePointer) {
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
  }

  const offsetOf = (star: StarPoint) => {
    const layer = layers[star.depth + 1];
    return {
      x: layer ? Number(gsap.getProperty(layer, "x")) || 0 : 0,
      y: layer ? Number(gsap.getProperty(layer, "y")) || 0 : 0
    };
  };

  const zoomTo = (box: ViewBox | null) => {
    parallaxOn = box === null;
    if (!parallaxOn) shift(0, 0);
    gsap.to(view, {
      ...(box ?? FULL),
      duration: 0.9,
      ease: "power3.inOut",
      overwrite: true,
      onUpdate: paintView
    });
  };

  let warping = false;
  // Hover constellation: lines draw out from the star to its nearest neighbours of the same category.
  let lines: SVGLineElement[] = [];
  const unlink = () => {
    const old = lines;
    lines = [];
    if (old.length === 0) return;
    gsap.killTweensOf(old);
    gsap.to(old, {
      opacity: 0,
      duration: 0.2,
      onComplete: () => old.forEach((line) => line.remove())
    });
  };
  const link = (star: StarPoint) => {
    unlink();
    if (warping) return;
    const accent = accentOf(star);
    const from = offsetOf(star);
    const lengths: number[] = [];
    lines = star.near.flatMap((slug) => {
      const target = bySlug.get(slug);
      if (!target) return [];
      const to = offsetOf(target);
      const line = svgEl("line", `blog-constellation__link blog-card--${accent}`);
      line.setAttribute("x1", String(star.x + from.x));
      line.setAttribute("y1", String(star.y + from.y));
      line.setAttribute("x2", String(target.x + to.x));
      line.setAttribute("y2", String(target.y + to.y));
      const length = Math.hypot(
        target.x + to.x - star.x - from.x,
        target.y + to.y - star.y - from.y
      );
      lengths.push(length);
      line.style.strokeDasharray = String(length);
      linkLayer.append(line);
      return [line];
    });
    if (lines.length === 0) return;
    gsap.fromTo(
      lines,
      { strokeDashoffset: (i: number) => lengths[i] ?? 0 },
      { strokeDashoffset: 0, duration: 0.35, ease: "power2.out", stagger: 0.05 }
    );
  };

  // Warp: every star becomes a streak flying away from the clicked one, which flares.
  let warpTl: gsap.core.Timeline | null = null;
  let restoreTimer = 0;
  const resetWarp = () => {
    warpLayer.replaceChildren();
    gsap.set([...layers, warpLayer], { clearProps: "opacity" });
    root.removeAttribute("data-warp");
    parallaxOn = view.w >= VIEW.w;
    warping = false;
  };
  const warp = (star: StarPoint, done: () => void) => {
    if (warping) return;
    unlink();
    warping = true;
    parallaxOn = false;
    root.setAttribute("data-warp", "");
    const zoomed = root.getAttribute("data-zoom");
    const origin = offsetOf(star);
    const ox = star.x + origin.x;
    const oy = star.y + origin.y;

    const streaks = points.flatMap((p) => {
      if (p === star) return [];
      const o = offsetOf(p);
      const dx = p.x + o.x - ox;
      const dy = p.y + o.y - oy;
      const dist = Math.hypot(dx, dy) || 1;
      const line = svgEl("line", "blog-constellation__streak");
      line.classList.add(`blog-card--${accentOf(p)}`);
      line.setAttribute("stroke-width", String(Math.round(p.r * 17) / 10));
      if (zoomed && p.category !== zoomed) line.style.opacity = "0.1";
      warpLayer.append(line);
      return [{ line, dist, ux: dx / dist, uy: dy / dist }];
    });
    const flare = svgEl(
      "circle",
      `blog-constellation__flare blog-card--${accentOf(star)}`
    );
    flare.setAttribute("cx", String(ox));
    flare.setAttribute("cy", String(oy));
    flare.setAttribute("r", String(star.r));
    warpLayer.append(flare);
    // The streaks take over from the stars on the same frame, so there is no flash.
    gsap.set(layers.slice(1), { opacity: 0 });

    const progress = { p: 0 };
    const paint = () => {
      const p = progress.p;
      for (const s of streaks) {
        const tail = s.dist * (1 + 2.5 * p * p) + 60 * p * p;
        const head = tail + p * (20 + s.dist * 0.45);
        s.line.setAttribute("x1", String(ox + s.ux * tail));
        s.line.setAttribute("y1", String(oy + s.uy * tail));
        s.line.setAttribute("x2", String(ox + s.ux * head));
        s.line.setAttribute("y2", String(oy + s.uy * head));
      }
    };
    paint();
    warpTl = gsap
      .timeline({
        onComplete: () => {
          // If the route change does not happen, put the map back instead of leaving it streaked.
          restoreTimer = window.setTimeout(resetWarp, WARP_RESTORE_MS);
          try {
            done();
          } catch {
            resetWarp();
          }
        }
      })
      .to(progress, { p: 1, duration: WARP_SECONDS, ease: "power2.in", onUpdate: paint }, 0)
      .fromTo(
        flare,
        { scale: 1, opacity: 1 },
        { scale: 9, opacity: 0, duration: WARP_SECONDS, ease: "power2.in", transformOrigin: "50% 50%" },
        0
      )
      .to(layers.slice(0, 1), { opacity: 0.2, duration: WARP_SECONDS }, 0)
      .to(warpLayer, { opacity: 0, duration: 0.2, ease: "none" }, WARP_SECONDS - 0.2);
  };
  const dispose = () => {
    window.clearTimeout(restoreTimer);
    warpTl?.kill();
    gsap.killTweensOf([view, warpLayer, ...layers, ...lines]);
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerleave", onLeave);
    linkLayer.replaceChildren();
    warpLayer.replaceChildren();
    gsap.set([...layers, warpLayer], { clearProps: "transform,opacity" });
    root.removeAttribute("data-warp");
    svg.setAttribute("viewBox", boxString(FULL));
  };

  return { api: { zoomTo, link, unlink, warp }, dispose };
}
