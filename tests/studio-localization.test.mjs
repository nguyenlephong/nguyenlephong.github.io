import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) => {
  const source = readFileSync(filename, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;
  module._compile(output, filename);
};

const localizedContent = require("../src/app/[locale]/(site)/studio/studio.localized-content.ts");
const localizedDemos = require("../src/app/[locale]/(site)/studio/studio.localized-demos.ts");
const { reactFlowSystemBlueprintDemo: englishDemo } = require("../src/app/[locale]/(site)/studio/studio.react-flow-system-blueprint.ts");
const { studioAiSetupNotesByLocale } = require("../src/app/[locale]/(site)/studio/studio-ai-workflow-steps.ts");

function flattenChecklistSteps(checklist) {
  const flattened = [];
  const visit = (sectionId, steps) => {
    for (const step of steps) {
      flattened.push({
        key: `${checklist.id}/${sectionId}/${step.id}`,
        id: step.id,
        label: step.label
      });
      if (step.children) visit(sectionId, step.children);
    }
  };

  for (const section of checklist.sections) visit(section.id, section.steps);
  return flattened;
}

test("Studio English and Vietnamese content preserve structure and contextual meaning", () => {
  const englishSkills = localizedContent.getLocalizedStudioAiSkills("en");
  const vietnameseSkills = localizedContent.getLocalizedStudioAiSkills("vi");
  assert.equal(englishSkills.length, 26);
  assert.equal(vietnameseSkills.length, englishSkills.length);
  assert.deepEqual(vietnameseSkills.map((skill) => skill.id), englishSkills.map((skill) => skill.id));

  for (const skill of englishSkills) {
    assert.equal(skill.markdown.trim().split("\n")[0], `# ${skill.title}`);
  }
  for (const skill of vietnameseSkills) {
    assert.equal(skill.markdown.trim().split("\n")[0], `# ${skill.title}`);
  }
  assert.equal(
    vietnameseSkills.find((skill) => skill.id === "design-system-ui-craft")?.title,
    "Design system và chất lượng UI"
  );

  const englishChecklists = localizedContent.getLocalizedStudioWorkflowChecklists("en");
  const vietnameseChecklists = localizedContent.getLocalizedStudioWorkflowChecklists("vi");
  assert.equal(englishChecklists.length, 14);
  assert.equal(vietnameseChecklists.length, englishChecklists.length);
  assert.deepEqual(vietnameseChecklists.map((checklist) => checklist.id), englishChecklists.map((checklist) => checklist.id));

  const englishSteps = englishChecklists.flatMap(flattenChecklistSteps);
  const vietnameseSteps = vietnameseChecklists.flatMap(flattenChecklistSteps);
  assert.equal(englishSteps.length, 215);
  assert.equal(new Set(englishSteps.map((step) => step.key)).size, englishSteps.length);
  assert.deepEqual(vietnameseSteps.map((step) => step.key), englishSteps.map((step) => step.key));

  const contextualLabels = new Map(vietnameseSteps.map((step) => [step.key, step.label]));
  assert.equal(
    contextualLabels.get("capstone-production-project/feature-set/scope"),
    "Bắt đầu bằng Modular Monolith trước khi tách service."
  );
  assert.equal(
    contextualLabels.get("release-readiness/quality/scope"),
    "Xác nhận phạm vi PR khớp với ticket và không giấu việc dọn dẹp ngoài yêu cầu."
  );
  assert.equal(
    contextualLabels.get("engineering-delivery-checklist/post-rollout/review"),
    "Nhờ AI review sau rollout, gồm kết quả, metric, vấn đề, tác động tới người dùng, technical debt, việc cần làm và bài học."
  );

  const { en: englishNotes, vi: vietnameseNotes } = studioAiSetupNotesByLocale;
  assert.equal(englishNotes.length, 6);
  assert.deepEqual(vietnameseNotes.map((note) => note.id), englishNotes.map((note) => note.id));
  assert.equal(vietnameseNotes[0].title, "Cách tôi phối hợp các công cụ AI");
});

test("Vietnamese system blueprint keeps its structure and technical labels and localizes explanations", () => {
  const vietnameseDemo = localizedDemos.localizeStudioBlueprint(englishDemo);
  const ids = (items) => items.map((item) => item.id);
  assert.deepEqual(ids(vietnameseDemo.views), ids(englishDemo.views));
  assert.deepEqual(ids(vietnameseDemo.nodes), ids(englishDemo.nodes));
  assert.deepEqual(ids(vietnameseDemo.edges), ids(englishDemo.edges));
  vietnameseDemo.views.forEach((view, index) => {
    assert.deepEqual(ids(view.nodes), ids(englishDemo.views[index].nodes));
  });

  assert.notEqual(vietnameseDemo.views[0].title, englishDemo.views[0].title);
  assert.notEqual(vietnameseDemo.views[0].description, englishDemo.views[0].description);
  assert.notEqual(vietnameseDemo.nodes[0].detail, englishDemo.nodes[0].detail);

  const title = (demo, id) => demo.nodes.find((node) => node.id === id)?.title;
  const label = (demo, id) => demo.edges.find((edge) => edge.id === id)?.label;
  assert.equal(title(englishDemo, "api-gateway-blueprint"), "API Gateway");
  assert.equal(title(vietnameseDemo, "api-gateway-blueprint"), "API Gateway");
  assert.equal(title(vietnameseDemo, "client-phone"), "Di động / Trình duyệt");
  assert.equal(label(englishDemo, "lb-frontend"), "healthy target");
  assert.equal(label(vietnameseDemo, "lb-frontend"), "đích đạt health check");
});
