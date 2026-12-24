import { loadGsap, MOTION_OK } from "@/components/motion/loadGsap";
import { track } from "@/lib/analytics";
import "./blog-diagram-steps.css";

/**
 * Plays authored drawings that show an order in time (`<figure data-dgm-play>`):
 * each `<g data-step="n">` fades in and its accent lines draw themselves.
 * The inline SVG is already the finished drawing, so without this module, or
 * with reduced motion, the reader sees the last frame and nothing is missing.
 */

const REPLAY: Record<"en" | "vi", string> = {
  en: "Play the steps again",
  vi: "Chạy lại từng bước"
};

const STEP_SECONDS = 0.9;

const stepNumber = (group: SVGGElement): number => Number(group.dataset["step"]);

export async function mountDiagramSteps(
  root: HTMLElement,
  locale: string
): Promise<() => void> {
  if (!window.matchMedia(MOTION_OK).matches) return () => {};
  const { gsap, ScrollTrigger } = await loadGsap();
  // matchMedia reverts everything if the reader turns on reduced motion mid-visit.
  const mm = gsap.matchMedia(root);

  mm.add(MOTION_OK, () => {
    const buttons = [...root.querySelectorAll<HTMLElement>("figure[data-dgm-play]")].map((figure) => {
      const steps = [...figure.querySelectorAll<SVGGElement>("g[data-step]")].sort(
        (a, b) => stepNumber(a) - stepNumber(b)
      );
      const timeline = gsap.timeline({ paused: true });
      steps.forEach((step, index) => {
        const at = index * STEP_SECONDS;
        timeline.fromTo(step, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power1.out" }, at);
        step
          .querySelectorAll<SVGGeometryElement>(".dgm-flow:not([stroke-dasharray])")
          .forEach((line) => {
            const length = line.getTotalLength();
            timeline.fromTo(
              line,
              { strokeDasharray: length, strokeDashoffset: length },
              { strokeDasharray: length, strokeDashoffset: 0, duration: 0.6, ease: "power2.inOut" },
              at
            );
          });
      });

      // A drawing the reader is already looking at stays finished: hiding it now would read as a flicker.
      if (figure.getBoundingClientRect().top > window.innerHeight) {
        ScrollTrigger.create({
          trigger: figure,
          start: "top 65%",
          once: true,
          onEnter: () => timeline.restart()
        });
      } else {
        timeline.progress(1);
      }

      const button = document.createElement("button");
      button.type = "button";
      button.className = "dgm-replay";
      button.textContent = REPLAY[locale === "vi" ? "vi" : "en"];
      button.addEventListener("click", () => {
        timeline.restart();
        track("blog_diagram_replay", { diagram: figure.dataset["dgmPlay"] ?? "" });
      });
      figure.querySelector("svg")?.after(button);
      return button;
    });

    return () => buttons.forEach((button) => button.remove());
  });

  return () => mm.revert();
}
