"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { loadGsap, MOTION_OK, whenIdle } from "@/components/motion/loadGsap";

// The career rail, drawn like a git graph in one SVG beside the role list.
// Lane 0 is the career line (Zalo PC from 2024); lane 1 is the NDSVN detour that
// forks off the senior role and merges back into the Lead role. Node positions are
// measured from the rows (`[data-node]` on each date line), so the drawing follows
// the text at every width and when a <details> opens.
export type NodeKind = "merge" | "branch" | "fork" | "commit" | "leaf";

type GraphNode = { kind: NodeKind; y: number };
type Geometry = {
  w: number;
  h: number;
  x0: number;
  x1: number;
  nodes: GraphNode[];
};

type Props = {
  listRef: RefObject<HTMLElement | null>;
  forkNote: string;
  mergeNote: string;
};

const BEND = 44;
const INSET = 7;

function measure(list: HTMLElement): Geometry | null {
  const row = list.querySelector<HTMLElement>(".xp-row");
  if (!row) return null;
  const listTop = list.getBoundingClientRect().top;
  // Computed grid tracks are resolved to px; the first one is the rail column.
  const w = parseFloat(getComputedStyle(row).gridTemplateColumns);
  const nodes = Array.from(
    list.querySelectorAll<HTMLElement>("[data-node]")
  ).map((el) => {
    const cs = getComputedStyle(el);
    const top = el.getBoundingClientRect().top - listTop;
    return {
      kind: el.dataset["node"] as NodeKind,
      y: Math.round(
        top + parseFloat(cs.paddingTop) + parseFloat(cs.lineHeight) / 2
      )
    };
  });
  if (!w || nodes.length === 0) return null;
  return {
    w,
    h: Math.ceil(list.offsetHeight),
    x0: INSET,
    x1: w - INSET,
    nodes
  };
}

export default function CareerGraph({ listRef, forkNote, mergeNote }: Props) {
  const [g, setG] = useState<Geometry | null>(null);
  const pulse = useRef<SVGCircleElement>(null);
  const head = useRef<SVGGElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = measure(list);
        setG((prev) =>
          JSON.stringify(prev) === JSON.stringify(next) ? prev : next
        );
      });
    };
    // Height changes cover resize, font swap and <details> toggles.
    const ro = new ResizeObserver(update);
    ro.observe(list);
    void document.fonts?.ready.then(update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [listRef]);

  // One pulse on the merge-back node the first time it is in view.
  const hasGeometry = g !== null;
  useEffect(() => {
    const ring = pulse.current;
    if (!ring) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        ring.dataset["seen"] = "true";
        io.disconnect();
      },
      { rootMargin: "0px 0px -40% 0px" }
    );
    io.observe(ring);
    return () => io.disconnect();
  }, [hasGeometry]);

  // The pen: the rail draws with scroll (pen at mid-viewport) and each node pops when the pen
  // reaches it. GSAP replaces the CSS view() timeline so every browser gets it, not only
  // those with scroll-driven animations. Rebuilt whenever the geometry is re-measured.
  const svgRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = svgRef.current;
    const list = listRef.current;
    const tip = head.current;
    if (!svg || !list || !tip || !g || !window.matchMedia(MOTION_OK).matches)
      return;
    let cancelled = false;
    let revert = () => {};
    const cancelIdle = whenIdle(async () => {
      const { gsap } = await loadGsap();
      if (cancelled) return;
      const mm = gsap.matchMedia(svg);
      mm.add(MOTION_OK, () => {
        // GSAP owns the draw: the CSS view() timeline would override its inline clip-path.
        svg.style.animation = "none";
        const nodes = gsap.utils.toArray<SVGCircleElement>(
          ".xp-graph-node",
          svg
        );
        // Date lines in node order: the row whose node the pen passed last is the one being read.
        const rows = Array.from(
          list.querySelectorAll<HTMLElement>("[data-node]"),
          (el) => el.closest<HTMLElement>(".xp-row")
        );
        const moveTip = gsap.quickTo(tip, "y", {
          duration: 0.35,
          ease: "power3.out"
        });
        let headRow: HTMLElement | null = null;
        const follow = (pen: number) => {
          moveTip(Math.min(pen, g.nodes[g.nodes.length - 1]?.y ?? pen));
          let index = -1;
          g.nodes.forEach((n, i) => {
            if (n.y <= pen + 4) index = i;
          });
          const row = rows[index] ?? null;
          if (row === headRow) return;
          headRow?.removeAttribute("data-head");
          row?.setAttribute("data-head", "");
          headRow = row;
        };
        tip.style.visibility = "visible";
        const reached = new Set<SVGCircleElement>();
        const reach = (pen: number, pop: boolean) => {
          for (const node of nodes) {
            if (reached.has(node) || Number(node.getAttribute("cy")) > pen + 4)
              continue;
            reached.add(node);
            if (pop)
              gsap.fromTo(
                node,
                { scale: 0.3 },
                {
                  scale: 1,
                  duration: 0.45,
                  ease: "back.out(2.5)",
                  transformOrigin: "50% 50%"
                }
              );
          }
        };
        const tween = gsap.fromTo(
          svg,
          { clipPath: `inset(-16px -192px ${g.h}px -16px)` },
          {
            clipPath: "inset(-16px -192px -16px -16px)",
            ease: "none",
            scrollTrigger: {
              trigger: list,
              start: "top 50%",
              end: "bottom 50%",
              scrub: 0.4,
              onUpdate: (self) => {
                reach(self.progress * g.h, true);
                follow(self.progress * g.h);
              }
            }
          }
        );
        // Nodes the pen has already passed when the page loads mid-way stay quiet.
        reach((tween.scrollTrigger?.progress ?? 0) * g.h, false);
        follow((tween.scrollTrigger?.progress ?? 0) * g.h);
        return () => {
          svg.style.animation = "";
          tip.style.visibility = "";
          headRow?.removeAttribute("data-head");
        };
      });
      revert = () => mm.revert();
    });
    return () => {
      cancelled = true;
      cancelIdle();
      revert();
    };
  }, [g, listRef]);

  if (!g) return null;
  const { w, h, x0, x1, nodes } = g;
  const merge = nodes.find((n) => n.kind === "merge");
  const fork = nodes.find((n) => n.kind === "fork");
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  const mid = (x0 + x1) / 2;
  const half = BEND / 2;
  const branch =
    merge && fork
      ? `M${x0} ${fork.y} C${x0} ${fork.y - half} ${x1} ${fork.y - half} ${x1} ${fork.y - BEND}` +
        ` V${merge.y + BEND} C${x1} ${merge.y + half} ${x0} ${merge.y + half} ${x0} ${merge.y}`
      : null;

  return (
    <>
      <svg
        ref={svgRef}
        className="xp-graph"
        width={w}
        height={h}
        aria-hidden="true"
        focusable="false"
      >
        {first && last && (
          <path className="xp-graph-main" d={`M${x0} ${first.y} V${last.y}`} />
        )}
        {branch && <path className="xp-graph-branch" d={branch} />}
        {merge && fork && (
          <>
            <text
              className="xp-graph-note"
              transform={`translate(${mid + 4} ${merge.y + BEND + 8}) rotate(-90)`}
              textAnchor="end"
            >
              {mergeNote}
            </text>
            <text
              className="xp-graph-note"
              transform={`translate(${mid + 4} ${fork.y - BEND - 8}) rotate(-90)`}
              textAnchor="start"
            >
              {forkNote}
            </text>
          </>
        )}
        {nodes.map((n, i) => (
          <circle
            key={i}
            className={`xp-graph-node is-${n.kind}`}
            cx={n.kind === "branch" ? x1 : x0}
            cy={n.y}
            r={n.kind === "merge" ? 6.5 : n.kind === "leaf" ? 3.5 : 5}
          />
        ))}
        {merge && (
          <circle
            ref={pulse}
            className="xp-graph-pulse"
            cx={x0}
            cy={merge.y}
            r={6.5}
          />
        )}
      </svg>
      {/* HEAD: the pen tip riding the main line. Its own SVG so the draw clip does not cut it in half; hidden without motion. */}
      <svg
        className="xp-graph xp-graph-tip"
        width={w}
        height={h}
        aria-hidden="true"
        focusable="false"
      >
        <g
          ref={head}
          className="xp-graph-head"
          transform={`translate(${x0} 0)`}
        >
          <circle className="xp-graph-head-halo" r={11} />
          <circle className="xp-graph-head-dot" r={4} />
        </g>
      </svg>
    </>
  );
}
