import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { fillDiagramFigures, renderC4Figure, roundedPath } from "../scripts/c4/render.mjs";
import { C4_SPECS } from "../scripts/c4/specs.mjs";
import { syncC4Posts } from "../scripts/render-c4-diagrams.mjs";
import { hasArticleDiagram, hasArticleDiagramSteps, hasArticlePicture } from "../src/lib/content/article-html.ts";

test("C4 figures in blog posts match scripts/c4/specs.mjs", () => {
  assert.deepEqual(syncC4Posts({ check: true }), [], "run node scripts/render-c4-diagrams.mjs");
});

test("every C4 view renders in both locales with an accessible title and real node details", () => {
  const ids = new Set(C4_SPECS.map((spec) => spec.id));
  for (const spec of C4_SPECS) {
    for (const locale of ["en", "vi"]) {
      const html = renderC4Figure(spec, locale);
      assert.match(html, new RegExp(`aria-labelledby="c4-${spec.id}-${locale}-title c4-${spec.id}-${locale}-desc"`));
      assert.match(html, /<svg[^>]*><title id=/, `${spec.id} title is the first child of the svg`);
      assert.doesNotMatch(html, /—/, `${spec.id} ${locale} has an em dash`);
      assert.doesNotMatch(html, /undefined/, `${spec.id} ${locale} has a missing string`);
    }
    for (const node of spec.nodes) {
      if (node.drill) assert.ok(ids.has(node.drill), `${spec.id}:${node.id} drills into a missing view`);
    }
  }
});

test("hand-drawn diagram figures keep their svg, unknown empty placeholders still fail", () => {
  const drawn = '<figure class="blog-figure" data-blog-diagram="my-flow"><svg viewBox="0 0 10 10"></svg></figure>';
  assert.equal(fillDiagramFigures(drawn, new Map(), "en"), drawn);
  assert.throws(() => fillDiagramFigures('<figure data-blog-diagram="c4-typo"></figure>', new Map(), "en"), /unknown diagram c4-typo/);
});

test("C4 renderer refuses diagonal connectors and rounds elbows", () => {
  const spec = structuredClone(C4_SPECS[0]);
  spec.edges = [{ from: spec.nodes[0].id, to: spec.nodes[1].id, points: [[0, 0], [10, 10]] }];
  assert.throws(() => renderC4Figure(spec, "en"), /diagonal/);
  assert.equal(roundedPath([[0, 0], [40, 0], [40, 40]]), "M0,0 L32,0 Q40,0 40,8 L40,40");
});

test("the diagram viewer loads only for articles with a diagram figure and tracks its events", () => {
  assert.equal(hasArticleDiagram('<figure class="blog-figure" data-blog-diagram="c4-angi-context"><svg></svg></figure>'), true);
  assert.equal(hasArticleDiagram('<figure class="blog-figure"><img src="/a.webp" alt=""></figure>'), false);
  assert.equal(hasArticleDiagram('<p>data-blog-diagram="x"</p>'), false);
  const enhancer = readFileSync("src/components/article/ArticleEnhancers.tsx", "utf8");
  assert.match(enhancer, /if \(diagram\) \{\s*void import\("\.\/blog-diagram-viewer"\)/);
  const viewer = readFileSync("src/components/article/blog-diagram-viewer.ts", "utf8");
  for (const event of ["blog_diagram_open", "blog_diagram_select", "blog_diagram_switch"]) {
    assert.match(viewer, new RegExp(`track\\("${event}"`));
    assert.match(readFileSync("src/lib/analytics.ts", "utf8"), new RegExp(`\\| '${event}'`));
  }
  assert.match(viewer, /prefers-reduced-motion: reduce/);
});

test("the step player loads only for drawings that ask for it, and the drawing is complete without it", () => {
  assert.equal(hasArticleDiagramSteps('<figure class="blog-figure" data-dgm-play="cache-race"><svg></svg></figure>'), true);
  assert.equal(hasArticleDiagramSteps('<figure class="blog-figure" data-blog-diagram="x"><svg></svg></figure>'), false);
  assert.match(readFileSync("src/components/article/ArticleEnhancers.tsx", "utf8"), /if \(steps\) \{\s*void import\("\.\/blog-diagram-steps"\)/);
  assert.match(readFileSync("src/components/article/blog-diagram-steps.ts", "utf8"), /matchMedia\(MOTION_OK\)\.matches\) return/);
  const posts = ["content/blog-data/posts", "content/blog-data/vi/posts"].flatMap((dir) =>
    readdirSync(dir).filter((file) => file.endsWith(".json")).map((file) => `${dir}/${file}`)
  );
  for (const path of posts) {
    const { html } = JSON.parse(readFileSync(path, "utf8"));
    for (const [figure] of html.matchAll(/<figure[^>]*\bdata-dgm-play[^>]*>[\s\S]*?<\/figure>/g)) {
      assert.match(figure, /data-dgm-play="[a-z0-9-]+"/, `${path}: the figure needs an id for analytics`);
      assert.ok((figure.match(/<g data-step="\d+"/g) ?? []).length >= 3, `${path}: a played drawing needs at least 3 steps`);
      assert.doesNotMatch(figure, /<(?:animate|script|style)\b|\bopacity="0"/, `${path}: the drawing must be finished without script`);
    }
  }
});

test("an ordinary picture loads the viewer only when a reader opens it", () => {
  assert.equal(hasArticlePicture('<figure class="blog-figure blog-photo-figure"><img src="/a.webp" alt=""></figure>'), true);
  assert.equal(hasArticlePicture("<p>text only</p>"), false);
  const zoom = readFileSync("src/components/article/figure-zoom.ts", "utf8");
  assert.match(zoom, /import type \{ DiagramViewer \}/);
  assert.match(zoom, /await import\("\.\/blog-diagram-viewer"\)/);
});
