// The /apps "apps open from their icons" story, in plain functions the dock island calls once GSAP is loaded.
// Every function only runs under MOTION_OK; the server HTML is already the finished, still page.
type Gsap = typeof import("gsap").gsap;
type DraggableType = typeof import("gsap/Draggable").Draggable;
type ScrollTriggerType = typeof import("gsap/ScrollTrigger").ScrollTrigger;

export const HOVER_OK = "(hover: hover) and (pointer: fine)";

const px = (n: number): string => `${Math.round(n * 10) / 10}px`;
const inset = (
  t: number,
  r: number,
  b: number,
  l: number,
  round: number
): string => `inset(${px(t)} ${px(r)} ${px(b)} ${px(l)} round ${px(round)})`;

/** Scroll the hero icons down into their dock slots; the dock fills in and gives a small squash as they land. */
export function flyIntoDock(
  gsap: Gsap,
  page: HTMLElement,
  dock: HTMLElement
): void {
  const flyers = gsap.utils.toArray<HTMLElement>(".apps-hero-fly", page);
  const slots = flyers.map((fly) =>
    dock.querySelector<HTMLElement>(
      `.apps-dock-link[data-app="${fly.dataset["app"]}"] .apps-dock-icon`
    )
  );
  if (flyers.length === 0 || slots.some((slot) => !slot)) return;
  const lenses = gsap.utils.toArray<HTMLElement>(".apps-dock-lens", dock);
  const drags = gsap.utils.toArray<HTMLElement>(".apps-hero-drag", page);
  const bobs = gsap.utils.toArray<HTMLElement>(".apps-hero-bob", page);
  const labels = gsap.utils.toArray<HTMLElement>(
    ".apps-hero-name, .apps-hero-hint",
    page
  );
  const end = (): number => Math.round(window.innerHeight * 0.55);

  // Where each icon must sit, in its own transform, so that at scroll `end` it covers its dock slot exactly.
  // The dock is sticky to the viewport bottom by then, so its slot's viewport top is fixed.
  const target = (fly: HTMLElement, index: number) => {
    const slot = slots[index] as HTMLElement;
    const box = fly.getBoundingClientRect();
    const left = box.left - Number(gsap.getProperty(fly, "x"));
    const topInDoc =
      box.top + window.scrollY - Number(gsap.getProperty(fly, "y"));
    const slotBox = slot.getBoundingClientRect();
    const dockBox = dock.getBoundingClientRect();
    const stickyBottom = Number.parseFloat(getComputedStyle(dock).bottom) || 16;
    const slotTopAtEnd =
      window.innerHeight - stickyBottom - (dockBox.bottom - slotBox.top);
    return {
      x: slotBox.left - left,
      y: slotTopAtEnd + end() - topInDoc,
      scale: slot.offsetWidth / fly.offsetWidth
    };
  };

  // opacity, not autoAlpha: the dock links must stay focusable before the icons land.
  gsap.set([dock, ...lenses], { opacity: 0 });
  const bob = gsap.to(bobs, {
    y: -10,
    duration: 1.6,
    ease: "sine.inOut",
    yoyo: true,
    repeat: -1,
    stagger: { each: 0.45 }
  });
  let squashing: gsap.core.Tween | null = null;
  const squash = () => {
    squashing = gsap.fromTo(
      dock,
      { scaleX: 1.06, scaleY: 0.9 },
      {
        scaleX: 1,
        scaleY: 1,
        duration: 0.7,
        ease: "elastic.out(1, 0.4)",
        transformOrigin: "50% 100%"
      }
    );
  };

  gsap
    .timeline({
      scrollTrigger: {
        start: 0,
        end,
        scrub: 0.6,
        invalidateOnRefresh: true,
        // The slots are measured on refresh; a squash caught mid-bounce would skew them.
        onRefreshInit: () => {
          squashing?.kill();
          gsap.set(dock, { scaleX: 1, scaleY: 1 });
        },
        onLeave: () => {
          bob.pause();
          squash();
        },
        onEnterBack: () => bob.play(),
        // A dragged icon snaps home before it flies, or it would land off its slot.
        onUpdate: (self) => {
          if (self.progress > 0)
            gsap.to(drags, { x: 0, y: 0, duration: 0.3, overwrite: "auto" });
        }
      }
    })
    .fromTo(
      flyers,
      { x: 0, y: 0, scale: 1 },
      {
        x: (i, el: HTMLElement) => target(el, i).x,
        y: (i, el: HTMLElement) => target(el, i).y,
        scale: (i, el: HTMLElement) => target(el, i).scale,
        ease: "power2.inOut",
        duration: 1,
        stagger: 0.08
      },
      0
    )
    .to(labels, { opacity: 0, duration: 0.25 }, 0)
    .to(dock, { opacity: 1, duration: 0.35 }, 0.8)
    .set(lenses, { opacity: 1 }, ">")
    .set(flyers, { autoAlpha: 0 }, "<");
}

/** Each stage below the fold opens out of its own small icon as it scrolls in, like an app launching. */
export function openStagesFromIcons(gsap: Gsap, page: HTMLElement): void {
  const stages = gsap.utils
    .toArray<HTMLElement>(".apps-stage", page)
    .filter((stage) => stage.getBoundingClientRect().top > window.innerHeight);
  for (const stage of stages) {
    const icon = stage.querySelector<HTMLElement>(".apps-stage-icon");
    if (!icon) continue;
    const closed = () => {
      const s = stage.getBoundingClientRect();
      const i = icon.getBoundingClientRect();
      return inset(
        i.top - s.top,
        s.right - i.right,
        s.bottom - i.bottom,
        i.left - s.left,
        10
      );
    };
    const open = () =>
      inset(
        0,
        0,
        0,
        0,
        Number.parseFloat(getComputedStyle(stage).borderTopLeftRadius) || 0
      );
    gsap.fromTo(
      stage,
      { clipPath: closed },
      {
        clipPath: open,
        ease: "power2.inOut",
        scrollTrigger: {
          id: `open-${stage.dataset["app"]}`,
          trigger: stage,
          start: "top 92%",
          end: "top 30%",
          // A short lag behind the scroll makes the opening glide instead of tracking every wheel tick.
          scrub: 0.5,
          invalidateOnRefresh: true
        }
      }
    );
  }
}

/** Drag the hero icons anywhere; let go and they spring home. */
export function makeIconsDraggable(
  gsap: Gsap,
  Draggable: DraggableType,
  page: HTMLElement
): { wasDragged: () => boolean; kill: () => void } {
  let dragged = false;
  const draggables = Draggable.create(
    gsap.utils.toArray<HTMLElement>(".apps-hero-drag", page),
    {
      type: "x,y",
      zIndexBoost: false,
      onPress() {
        gsap.to(this["target"], {
          scale: 1.1,
          duration: 0.2,
          ease: "power2.out"
        });
      },
      onDragStart() {
        dragged = true;
      },
      onRelease() {
        gsap.to(this["target"], {
          x: 0,
          y: 0,
          scale: 1,
          duration: 1.2,
          ease: "elastic.out(1, 0.32)"
        });
        // The click that follows a drag must not launch the app.
        window.setTimeout(() => {
          dragged = false;
        }, 0);
      }
    }
  );
  return {
    wasDragged: () => dragged,
    kill: () => draggables.forEach((d) => d.kill())
  };
}

/**
 * Launch: the icon grows to fill the screen in the app's own colours, the page jumps to the stage underneath,
 * and the cover shrinks onto the stage card before it fades. Returns the timeline so callers can kill it.
 */
export function launchApp(
  gsap: Gsap,
  ScrollTrigger: ScrollTriggerType,
  cover: HTMLElement,
  stage: HTMLElement,
  from: Element
) {
  const r = from.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const style = getComputedStyle(stage);
  const radius = Number.parseFloat(style.borderTopLeftRadius) || 0;
  cover.style.backgroundColor = style.backgroundColor;
  cover.style.backgroundImage = style.backgroundImage;
  return gsap
    .timeline()
    .set(cover, {
      autoAlpha: 1,
      clipPath: inset(
        r.top,
        vw - r.right,
        vh - r.bottom,
        r.left,
        r.width * 0.27
      )
    })
    .to(cover, {
      clipPath: inset(0, 0, 0, 0, 0),
      duration: 0.55,
      ease: "expo.inOut"
    })
    .call(() => {
      const top =
        stage.getBoundingClientRect().top +
        window.scrollY -
        Number.parseFloat(style.scrollMarginTop || "0");
      window.scrollTo({ top, behavior: "instant" });
      // Under the cover, finish the scrubbed opening so the card is whole when the cover lifts.
      ScrollTrigger.update();
      ScrollTrigger.getById(`open-${stage.dataset["app"]}`)
        ?.getTween()
        ?.progress(1);
    })
    .to(cover, {
      clipPath: () => {
        const s = stage.getBoundingClientRect();
        return inset(s.top, vw - s.right, vh - s.bottom, s.left, radius);
      },
      duration: 0.6,
      ease: "expo.out"
    })
    .to(cover, { autoAlpha: 0, duration: 0.3, ease: "power1.out" });
}
