"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

interface ArticleDiagramsProps {
  locale: string;
  diagram: boolean;
  steps: boolean;
}

/**
 * Mounts the diagram viewer and the step player, and only for an article that has such a drawing.
 * Each loads on its own, so an ordinary article downloads neither.
 */
export default function ArticleDiagrams({
  locale,
  diagram,
  steps
}: ArticleDiagramsProps) {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-article-content]");
    if (!root) return;

    let active = true;
    const cleanups: Array<() => void> = [];
    const keep = (cleanup: () => void) => {
      if (active) cleanups.push(cleanup);
      else cleanup();
    };

    if (diagram) {
      void import("./blog-diagram-viewer")
        .then(({ mountBlogDiagrams }) => {
          if (active) keep(mountBlogDiagrams(root, locale));
        })
        .catch(() => {
          // Without the viewer the inline SVG still reads fine.
        });
    }

    if (steps) {
      void import("./blog-diagram-steps")
        .then(({ mountDiagramSteps }) => (active ? mountDiagramSteps(root, locale).then(keep) : undefined))
        .catch(() => {
          // The inline SVG is already the finished drawing.
        });
    }

    return () => {
      active = false;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [locale, pathname, diagram, steps]);

  return null;
}
