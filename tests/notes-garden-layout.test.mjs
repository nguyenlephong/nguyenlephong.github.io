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

const ORDER = ["su-nghiep", "sach", "goc-nhin", "thoughts", "tiet-kiem", "mua-nha"];
const NOTES = Array.from({ length: 135 }, (_, i) => ({
  slug: `note-${i}`,
  topic: i % 29 === 0 ? "mua-xe" : ORDER[i % ORDER.length],
  minutes: 2 + ((i * 7) % 22)
}));

test("garden bed plants every note once, inside the view, the same way each time", async () => {
  const { layoutGarden, WIDE, NARROW } = await importTypeScriptModule(
    "src/components/notes/gardenLayout.ts"
  );
  for (const view of [WIDE, NARROW]) {
    const first = layoutGarden(NOTES, ORDER, view);
    const second = layoutGarden([...NOTES].reverse(), ORDER, view);

    assert.equal(first.plants.length, NOTES.length);
    assert.equal(new Set(first.plants.map((p) => p.slug)).size, NOTES.length, "each note once");
    assert.deepEqual(first, second, "input order does not move a plant");
    for (const p of first.plants) {
      assert.ok(p.x > 0 && p.x < view.w, `${p.slug} x inside the view`);
      assert.ok(p.y < view.h && p.y - p.h > 0, `${p.slug} stands inside the view`);
    }
    const orderOf = first.patches.map((patch) => patch.topic);
    assert.deepEqual(orderOf, [...ORDER, "mua-xe"], "patches follow the topic order, strays last");
    for (const patch of first.patches) {
      for (const p of first.plants.filter((plant) => plant.topic === patch.topic)) {
        assert.ok(p.x >= patch.x0 && p.x <= patch.x1, `${p.slug} stays in its patch`);
      }
    }
  }
});
