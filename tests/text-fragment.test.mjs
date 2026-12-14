import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function load() {
  const source = await readFile("src/components/blog/text-fragment.ts", "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}

test("a selected passage becomes a text fragment the browser can find", async () => {
  const { textFragment } = await load();
  assert.equal(textFragment("too short", "x"), null, "tiny selections are not worth a link");
  assert.equal(
    textFragment("  Every flag doubles\n the combinations  ", ""),
    "#:~:text=Every%20flag%20doubles%20the%20combinations",
    "short passages are quoted whole, whitespace collapsed"
  );
  assert.equal(textFragment("thứ-ba, mười & một giờ", ""), "#:~:text=th%E1%BB%A9%2Dba%2C%20m%C6%B0%E1%BB%9Di%20%26%20m%E1%BB%99t%20gi%E1%BB%9D", "reserved - , & are escaped");

  const passage = "When the official signal is scarce and the unofficial ones are everywhere, a missing emoji starts to look like data.";
  assert.equal(
    textFragment(passage, `Intro. ${passage}`),
    "#:~:text=When%20the%20official%20signal,to%20look%20like%20data.",
    "long passages use start,end"
  );
  const body = `When the official signal fades, people guess. ${passage}`;
  assert.equal(
    textFragment(passage, body).split(",")[0],
    "#:~:text=When%20the%20official%20signal%20is",
    "the start grows until it is unique in the article"
  );
});
