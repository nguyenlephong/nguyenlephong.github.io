import { track } from "@/lib/analytics";
import "./blog-code-blocks.css";

const COPY = {
  en: { code: "Code", copy: "Copy", copied: "Copied", failed: "Selected, press copy" },
  vi: { code: "Đoạn code", copy: "Copy", copied: "Đã copy", failed: "Đã bôi đen, bấm copy" }
} as const;

/** Gives every code block a copy button, and a Tab stop when it scrolls sideways. */
export function mountCodeBlocks(root: HTMLElement, locale: string): () => void {
  const copy = COPY[locale === "vi" ? "vi" : "en"];
  // Safari does not let the keyboard reach a scrolling block on its own.
  const watch = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const scrolls = target.scrollWidth > target.clientWidth;
      for (const [name, value] of [["tabindex", "0"], ["role", "group"], ["aria-label", copy.code]] as const) {
        if (scrolls) target.setAttribute(name, value);
        else target.removeAttribute(name);
      }
    }
  });

  const undo = [...root.querySelectorAll<HTMLElement>(".blog-content pre")].map((pre) => {
    const box = document.createElement("div");
    box.className = "code-block";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-block__copy";
    button.setAttribute("aria-label", copy.copy);
    // Read out by screen readers, which skip a changed label on the button they are on.
    const status = document.createElement("span");
    status.className = "code-block__status";
    status.setAttribute("role", "status");
    pre.replaceWith(box);
    box.append(pre, button, status);
    watch.observe(pre);

    let timer = 0;
    button.addEventListener("click", async () => {
      let result: "copied" | "failed" = "copied";
      try {
        await navigator.clipboard.writeText((pre.textContent ?? "").trimEnd());
      } catch {
        result = "failed";
        window.getSelection()?.selectAllChildren(pre);
      }
      button.setAttribute("aria-label", copy[result]);
      button.dataset["done"] = "";
      status.textContent = copy[result];
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        button.setAttribute("aria-label", copy.copy);
        delete button.dataset["done"];
        status.textContent = "";
      }, 2500);
      track("code_copy", { result });
    });
    return () => {
      window.clearTimeout(timer);
      box.replaceWith(pre);
    };
  });

  return () => {
    watch.disconnect();
    undo.forEach((restore) => restore());
  };
}
