import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { matchJob, FIT_TERMS, FIT_PRESETS, matchPreset } from "../src/components/fit/fit-match.ts";
import { firstSentence, joinFragments, buildBrief } from "../src/components/fit/brief.ts";

const ids = (terms) => terms.map((term) => term.id);

test("an English description matches proof in the order it asks, and lists gaps honestly", () => {
  const result = matchJob(
    "We need a Tech Lead with Kubernetes on AWS, strong TypeScript and React, Kafka experience, and a habit of mentoring engineers."
  );
  assert.deepEqual(ids(result.matched), ["leadership", "kubernetes", "aws", "typescript", "react", "mentoring"]);
  assert.deepEqual(ids(result.gaps), ["kafka"]);
});

test("a Vietnamese description matches without diacritics getting in the way", () => {
  const result = matchJob("Trưởng nhóm kỹ thuật, có kinh nghiệm tuyển dụng, đồng bộ dữ liệu và bảo mật hệ thống thanh toán.");
  assert.deepEqual(ids(result.matched), ["leadership", "hiring", "sync", "security"]);
  // The Napas work on disk is e-contract signing, not payments: the page has no payments proof.
  assert.deepEqual(ids(result.gaps), ["payments"]);
});

test("short phrases only match whole words", () => {
  // "results" holds "ts", "interested" holds "rest", "ai" is "who" in Vietnamese, "go live" is not Go.
  const result = matchJob("Interested in results? Bất kỳ ai cũng được. We go live soon.");
  assert.deepEqual(ids(result.matched), []);
  assert.deepEqual(ids(result.gaps), []);
  assert.deepEqual(ids(matchJob("C#, .NET 8 and Node.js, Next.js.").matched), ["dotnet", "node", "nextjs"]);
});

test("wording every job ad has is not read as a skill", () => {
  for (const line of [
    "You react quickly to customers, express ideas clearly and work with the rest of the team. Start date: Spring 2027.",
    "Our interview process has three rounds. The first interview is a phone screen. We value swift decisions.",
    "Annual performance review, social security, bank holidays off, regardless of gender identity.",
    "Quy trình phỏng vấn gồm 2 vòng. Được đào tạo, thưởng hiệu suất, lương chuyển qua ngân hàng, môi trường ổn định.",
    "Interview at our office in Hanoi or via Google Meet. We pay salary into your bank account. Có đào tạo khi vào làm.",
    "We design our interview process with care. Please attend the interview via Google Meet. Có đào tạo và hướng dẫn."
  ]) {
    const { matched, gaps } = matchJob(line);
    assert.deepEqual(ids([...matched, ...gaps]).filter((id) => id !== "process"), [], line);
  }
  // The same words as skills still count.
  assert.deepEqual(ids(matchJob("React and Express, GraphQL and REST, Spring, web performance").matched), ["react", "node", "api", "java", "performance"]);
  assert.deepEqual(ids(matchJob("Conduct technical interviews. Identity and access management.").matched), ["hiring", "auth"]);
  assert.deepEqual(ids(matchJob("Swift and Kotlin").gaps), ["swift"]);
  assert.deepEqual(ids(matchJob("Experience with React to build web apps").matched), ["react"]);
  assert.deepEqual(ids(matchJob("Lead the interview process for engineers").matched), ["hiring"]);
  assert.deepEqual(ids(matchJob("Run technical interviews via HackerRank").matched), ["hiring"]);
  for (const duty of ["Lead coding interviews via Zoom", "Take part in interviews on a regular basis", "Lead technical coding interviews via Zoom", "Own interviews on Zoom", "Help with interviews on site", "Improve our interview process"]) {
    assert.deepEqual(ids(matchJob(duty).matched), ["hiring"], duty);
  }
  for (const step of ["Technical interview via Zoom", "Step 2: interview via Google Meet", "- Interviews on site", "Candidates interview on Zoom"]) {
    assert.deepEqual(ids(matchJob(step).matched), [], step);
  }
  for (const duty of ["Có hướng dẫn junior trong team", "Có hướng dẫn cho các bạn junior"]) {
    assert.deepEqual(ids(matchJob(duty).matched), ["mentoring"], duty);
  }
});

test("every ref uses the grammar the dialog resolves, and presets name real terms", () => {
  const grammar = /^(xp:[a-zA-Z]+:(\d+|scope|tech)|case:(logiup|bonbon):(d\d|o\d|s\d|ctx)|stack:\d|pm:.+)$/;
  for (const term of FIT_TERMS) for (const ref of term.refs) assert.match(ref, grammar, `${term.id}: ${ref}`);
  assert.equal(new Set(FIT_TERMS.map((t) => t.id)).size, FIT_TERMS.length);
  for (const [preset, list] of Object.entries(FIT_PRESETS)) {
    const result = matchPreset(preset);
    assert.equal(result.matched.length + result.gaps.length, list.length, preset);
  }
});

test("experience refs point at bullets that exist in the messages", async () => {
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

test("a brief quotes one claim per proof and links one highlight for all of them", () => {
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

test("a skill with proof still has some when the project detail is hidden", () => {
  const hidden = FIT_TERMS.filter(({ refs }) => refs.length && refs.every((ref) => /^(case|pm):/.test(ref)));
  assert.deepEqual(ids(hidden), []);
});
