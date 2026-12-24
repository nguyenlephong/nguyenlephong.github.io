import type { DiagramViewer } from "./blog-diagram-viewer";
import "./figure-zoom.css";

const LABEL: Record<"en" | "vi", string> = { en: "Open large", vi: "Xem lớn" };
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';

/** Lets readers open the pictures of an article large. The viewer itself loads on the first tap. */
export function mountFigureZoom(root: HTMLElement, locale: string): () => void {
  const figures = [...root.querySelectorAll<HTMLElement>("figure.blog-figure:not([data-blog-diagram])")];
  const host = root.closest<HTMLElement>(".blog-article") ?? document.body;
  const listeners = new AbortController();
  let viewer: DiagramViewer | null = null;

  const open = async (figure: HTMLElement, source: "button" | "figure") => {
    const { DiagramViewer } = await import("./blog-diagram-viewer");
    if (listeners.signal.aborted) return;
    viewer ??= new DiagramViewer(locale, host);
    viewer.open(figure, figures, source, null);
  };

  const buttons = figures.flatMap((figure) => {
    const picture = figure.querySelector<HTMLElement | SVGSVGElement>("img, svg");
    if (!picture) return [];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "figure-zoom";
    button.innerHTML = ICON;
    button.title = LABEL[locale === "vi" ? "vi" : "en"];
    button.setAttribute("aria-label", button.title);
    const handle = (source: "button" | "figure") => () => void open(figure, source).catch(() => undefined);
    button.addEventListener("click", handle("button"), { signal: listeners.signal });
    // A linked picture keeps its link; the button still enlarges it.
    const linked = picture.closest("a") !== null;
    if (!linked) picture.addEventListener("click", handle("figure"), { signal: listeners.signal });
    figure.dataset["zoom"] = "";
    figure.append(button);
    return [button];
  });

  return () => {
    listeners.abort();
    buttons.forEach((button) => button.remove());
    figures.forEach((figure) => delete figure.dataset["zoom"]);
    viewer?.destroy();
  };
}
