import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

async function load() {
  const source = await readFile("src/components/fit/fit-match.ts", "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}

const ids = (terms) => terms.map((term) => term.id);

test("an English description matches proof in the order it asks, and lists gaps honestly", async () => {
  const { matchJob } = await load();
  const result = matchJob(
    "We need a Tech Lead with Kubernetes on AWS, strong TypeScript and React, Kafka experience, and a habit of mentoring engineers."
  );
  assert.deepEqual(ids(result.matched), ["leadership", "kubernetes", "aws", "typescript", "react", "mentoring"]);
  assert.deepEqual(ids(result.gaps), ["kafka"]);
});

test("a Vietnamese description matches without diacritics getting in the way", async () => {
  const { matchJob } = await load();
  const result = matchJob("Trưởng nhóm kỹ thuật, có kinh nghiệm tuyển dụng, đồng bộ dữ liệu và bảo mật hệ thống thanh toán.");
  assert.deepEqual(ids(result.matched), ["leadership", "hiring", "sync", "security"]);
  // The Napas work on disk is e-contract signing, not payments: the page has no payments proof.
  assert.deepEqual(ids(result.gaps), ["payments"]);
});

test("short phrases only match whole words", async () => {
  const { matchJob } = await load();
  // "results" holds "ts", "interested" holds "rest", "ai" is "who" in Vietnamese, "go live" is not Go.
  const result = matchJob("Interested in results? Bất kỳ ai cũng được. We go live soon.");
  assert.deepEqual(ids(result.matched), []);
  assert.deepEqual(ids(result.gaps), []);
  assert.deepEqual(ids(matchJob("C#, .NET 8 and Node.js, Next.js.").matched), ["dotnet", "node", "nextjs"]);
});

test("every ref uses the grammar the dialog resolves, and presets name real terms", async () => {
  const { FIT_TERMS, FIT_PRESETS, matchPreset } = await load();
  const grammar = /^(xp:[a-zA-Z]+:(\d+|scope|tech)|case:(logiup|bonbon):(d\d|o\d|s\d|ctx)|stack:\d|pm:.+)$/;
  for (const term of FIT_TERMS) for (const ref of term.refs) assert.match(ref, grammar, `${term.id}: ${ref}`);
  assert.equal(new Set(FIT_TERMS.map((t) => t.id)).size, FIT_TERMS.length);
  for (const [preset, list] of Object.entries(FIT_PRESETS)) {
    const result = matchPreset(preset);
    assert.equal(result.matched.length + result.gaps.length, list.length, preset);
  }
});

test("experience refs point at bullets that exist in the messages", async () => {
  const { FIT_TERMS } = await load();
  const en = JSON.parse(await readFile("messages/en.json", "utf8"));
  const roles = en.Experience.roles;
  for (const term of FIT_TERMS) {
    for (const ref of term.refs.filter((r) => r.startsWith("xp:"))) {
      const [, role, part] = ref.split(":");
      assert.ok(roles[role], `${ref}: unknown role`);
      if (/^\d+$/.test(part)) assert.ok(roles[role].contributions?.[part], `${ref}: no such bullet`);
    }
  }
});

async function loadBrief() {
  const source = await readFile("src/components/fit/brief.ts", "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}

test("a brief quotes one claim per proof and links one highlight for all of them", async () => {
  const { firstSentence, joinFragments, buildBrief } = await loadBrief();
  assert.equal(
    firstSentence("Raised success from 43.7% to 73.1% (Aug to Dec 2026). Logged every failure."),
    "Raised success from 43.7% to 73.1% (Aug to Dec 2026)."
  );
  assert.equal(firstSentence("Đã nâng tỉ lệ lên 73.1%. Ghi lại mọi lỗi."), "Đã nâng tỉ lệ lên 73.1%.");
  assert.equal(joinFragments(["#:~:text=a,b", null, "#:~:text=c"]), "#:~:text=a,b&text=c");
  assert.equal(joinFragments([null]), "");
  const brief = buildBrief({
    name: "N", roles: ["Lead @ Zalo PC", "Co-founder @ BonBon"], facts: ["Where: HCMC"], fit: "Fit: 3 of 4",
    proofs: ["One."], proofLabel: "Proof", proofUrl: "https://x/en#:~:text=One", resumeLabel: "CV", resumeUrl: "https://x/cv.pdf", linkedinUrl: "https://l"
  });
  assert.equal(brief, "N\nLead @ Zalo PC · Co-founder @ BonBon\nWhere: HCMC\n\nFit: 3 of 4\n- One.\n\nProof: https://x/en#:~:text=One\nCV: https://x/cv.pdf\nLinkedIn: https://l");
});
