"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

interface ArticleEnhancersProps {
  locale: string;
  pictures: boolean;
  code: boolean;
  diagram: boolean;
  steps: boolean;
}

/**
 * Mounts the copy buttons on code, the enlarge buttons on pictures, the diagram viewer and the step player,
 * each only where an article needs it.
 * Each loads on its own, so an ordinary article downloads neither.
 */
export default function ArticleEnhancers({
  locale,
  pictures,
  code,
  diagram,
  steps
}: ArticleEnhancersProps) {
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

    if (pictures) {
      void import("./figure-zoom")
        .then(({ mountFigureZoom }) => {
          if (active) keep(mountFigureZoom(root, locale));
        })
        .catch(() => {
          // The pictures still show at their size in the text.
        });
    }

    if (code) {
      void import("./blog-code-blocks")
        .then(({ mountCodeBlocks }) => {
          if (active) keep(mountCodeBlocks(root, locale));
        })
        .catch(() => {
          // The code still reads and selects fine without the button.
        });
    }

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
  }, [locale, pathname, pictures, code, diagram, steps]);

  return null;
}
