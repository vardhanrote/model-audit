import { test } from "node:test";
import assert from "node:assert/strict";

import {
  RUN_STAGES,
  buildAuditPayload,
  currentStageIndex,
  describeStages,
  isTerminalStatus,
} from "./auditRun.js";

const allModules = ["integrity", "static", "activation", "behavioral", "triggers"];

function modulesFlags(disabled = []) {
  return Object.fromEntries(allModules.map((id) => [id, !disabled.includes(id)]));
}

test("buildAuditPayload maps form state to the API schema", () => {
  const payload = buildAuditPayload({
    auditName: "  Qwen check ",
    basePath: " models/base ",
    candidatePath: "models/candidate",
    modules: [
      { id: "integrity", enabled: true },
      { id: "static", enabled: false },
    ],
    configuration: {
      generateHtml: true,
      generateJson: true,
      includeExplainability: true,
      runSupplementaryExperiments: false,
    },
  });

  assert.deepEqual(payload, {
    audit_name: "Qwen check",
    base_path: "models/base",
    candidate_path: "models/candidate",
    modules: { integrity: true, static: false },
    configuration: {
      generate_html: true,
      generate_json: true,
      include_explainability: true,
      run_supplementary_experiments: false,
    },
  });
});

test("isTerminalStatus", () => {
  assert.equal(isTerminalStatus("COMPLETED"), true);
  assert.equal(isTerminalStatus("FAILED"), true);
  assert.equal(isTerminalStatus("RUNNING"), false);
  assert.equal(isTerminalStatus("QUEUED"), false);
  assert.equal(isTerminalStatus(undefined), false);
});

test("currentStageIndex uses the stage name, then progress", () => {
  assert.equal(currentStageIndex(null), -1);
  assert.equal(currentStageIndex({ stage: "QUEUED", progress: 0 }), -1);
  assert.equal(currentStageIndex({ stage: "ACTIVATION_ANALYSIS", progress: 35 }), 2);
  // Static analysis sub-stage name not in RUN_STAGES.
  assert.equal(currentStageIndex({ stage: "TENSOR_COMPARISON", progress: 20 }), 1);
  assert.equal(currentStageIndex({ stage: "COMPLETED", progress: 100 }), RUN_STAGES.length);
});

test("describeStages marks running, skipped and pending stages", () => {
  const states = describeStages({
    status: "RUNNING",
    stage: "BEHAVIORAL_ANALYSIS",
    progress: 55,
    modules: modulesFlags(["activation"]),
  }).map((item) => item.state);

  assert.deepEqual(states, [
    "done",
    "done",
    "skipped",
    "active",
    "pending",
    "pending",
    "pending",
    "pending",
  ]);
});

test("describeStages marks the stage where a failed audit stopped", () => {
  const states = describeStages({
    status: "FAILED",
    stage: "FAILED",
    progress: 70,
    modules: modulesFlags(),
  }).map((item) => item.state);

  assert.deepEqual(states, [
    "done",
    "done",
    "done",
    "done",
    "failed",
    "pending",
    "pending",
    "pending",
  ]);
});

test("describeStages marks everything done when completed", () => {
  const states = describeStages({
    status: "COMPLETED",
    stage: "COMPLETED",
    progress: 100,
    modules: modulesFlags(["triggers"]),
  }).map((item) => item.state);

  assert.deepEqual(states, [
    "done",
    "done",
    "done",
    "done",
    "skipped",
    "done",
    "done",
    "done",
  ]);
});
