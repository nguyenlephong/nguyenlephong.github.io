import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function importTypeScriptModule(path) {
  const source = await readFile(path, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  });
  const encoded = Buffer.from(outputText).toString("base64");
  return import(`data:text/javascript;base64,${encoded}`);
}

const STARS = [
  ["zeta", "ai", 12, "Zeta"],
  ["alpha", "ai", 4, "Alpha"],
  ["beta", "culture", 30, "Beta"],
  ["gamma", "architecture", 8, "Gamma"]
];
const CATEGORIES = ["architecture", "culture", "ai"];

test("constellation layout is deterministic, in bounds, and ignores input order", async () => {
  const { layoutConstellation, VIEW } = await importTypeScriptModule(
    "src/components/blog/constellationLayout.ts"
  );
  const first = layoutConstellation(STARS, CATEGORIES);
  const second = layoutConstellation([...STARS].reverse(), CATEGORIES);

  assert.equal(first.points.length, STARS.length);
  assert.equal(first.clusters.length, CATEGORIES.length);
  const bySlug = (a, b) => a.slug.localeCompare(b.slug);
  assert.deepEqual([...first.points].sort(bySlug), [...second.points].sort(bySlug));
  for (const p of first.points) {
    assert.ok(p.x > 0 && p.x < VIEW.w && p.y > 0 && p.y < VIEW.h, `${p.slug} inside the map`);
  }
  const radius = (slug) => first.points.find((p) => p.slug === slug).r;
  assert.ok(radius("beta") > radius("alpha"), "longer reads draw bigger stars");
});

const MANY = Array.from({ length: 24 }, (_, i) => [
  `note-${i}-on-focus`,
  i % 2 ? "ai" : "culture",
  (i % 9) + 1,
  `Post number ${i} with a fairly long title that needs clipping`
]);

test("every star has a depth layer and same-category nearest neighbours", async () => {
  const { layoutConstellation } = await importTypeScriptModule(
    "src/components/blog/constellationLayout.ts"
  );
  const { points } = layoutConstellation(MANY, ["ai", "culture"]);
  const bySlug = new Map(points.map((p) => [p.slug, p]));
  const again = layoutConstellation([...MANY].reverse(), ["ai", "culture"]).points;
  const byName = (a, b) => a.slug.localeCompare(b.slug);

  assert.deepEqual([...points].sort(byName), [...again].sort(byName), "near and depth ignore input order");
  assert.equal(new Set(points.map((p) => p.depth)).size, 3, "all three layers are used");
  for (const p of points) {
    assert.ok([0, 1, 2].includes(p.depth), `${p.slug} depth in range`);
    assert.equal(p.near.length, 3);
    assert.ok(!p.near.includes(p.slug), `${p.slug} is not its own neighbour`);
    for (const slug of p.near) {
      assert.equal(bySlug.get(slug).category, p.category, `${slug} shares ${p.slug}'s category`);
    }
  }
  const small = layoutConstellation(STARS, CATEGORIES).points;
  assert.equal(small.find((p) => p.slug === "beta").near.length, 0, "a lone star has no neighbours");
  assert.equal(small.find((p) => p.slug === "zeta").near.length, 1);
});

test("dust, focus box, top stars and title clipping", async () => {
  const { layoutConstellation, layoutDust, focusBox, topStars, clipTitle, VIEW, TITLE_COUNT } =
    await importTypeScriptModule("src/components/blog/constellationLayout.ts");

  const dust = layoutDust(120);
  assert.equal(dust.length, 120);
  assert.deepEqual(dust, layoutDust(120), "dust is deterministic");
  for (const d of dust) {
    assert.ok(d.x >= 0 && d.x <= VIEW.w && d.y >= 0 && d.y <= VIEW.h, "dust inside the map");
  }

  const { points, clusters } = layoutConstellation(MANY, ["ai", "culture"]);
  for (const cluster of clusters) {
    const box = focusBox(cluster);
    assert.ok(Math.abs(box.w / box.h - VIEW.w / VIEW.h) < 0.01, "keeps the map aspect ratio");
    for (const p of points.filter((s) => s.category === cluster.category)) {
      assert.ok(p.x > box.x && p.x < box.x + box.w && p.y > box.y && p.y < box.y + box.h, `${p.slug} framed`);
    }
  }

  const top = topStars(points, "ai");
  assert.ok(top.length <= TITLE_COUNT && top.every((p) => p.category === "ai"));
  assert.ok(top.every((p, i) => i === 0 || top[i - 1].r >= p.r), "biggest first");

  // With label spacing, no two titles on one side of the centre sit closer than minGap.
  const cx = points.filter((p) => p.category === "ai").reduce((s, p) => s + p.x, 0) / top.length || 0;
  const spaced = topStars(points, "ai", TITLE_COUNT, { cx, minGap: 12 });
  for (const a of spaced)
    for (const b of spaced)
      if (a !== b && a.x >= cx === b.x >= cx) assert.ok(Math.abs(a.y - b.y) >= 12, "labels spaced");

  assert.equal(clipTitle("short"), "short");
  const clipped = clipTitle("x".repeat(60));
  assert.ok(clipped.length <= 26 && clipped.endsWith("…"));
});
