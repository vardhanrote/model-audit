import { test } from "node:test";
import assert from "node:assert/strict";

import {
  RUN_STAGES,
  buildAuditPayload,
  currentStageIndex,
  describeStages,
  getRiskSummary,
  isTerminalStatus,
  canCancel,
  canDelete,
  isCancelling,
  buildModelOptions,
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

test("getRiskSummary reads the score from result.risk_assessment", () => {
  const audit = {
    status: "COMPLETED",
    result: {
      risk_assessment: { overall_score: 41.5, classification: "MODERATE" },
    },
  };

  assert.deepEqual(getRiskSummary(audit), {
    score: 41.5,
    classification: "MODERATE",
  });
});

test("getRiskSummary keeps a score of 0", () => {
  const audit = { result: { risk_assessment: { overall_score: 0 } } };

  assert.deepEqual(getRiskSummary(audit), { score: 0, classification: null });
});

test("getRiskSummary returns null without a numeric score", () => {
  assert.equal(getRiskSummary(null), null);
  assert.equal(getRiskSummary({ result: null }), null);
  // The old, wrong location is not read.
  assert.equal(getRiskSummary({ result: { overall_score: 12 } }), null);
  assert.equal(
    getRiskSummary({ result: { risk_assessment: { overall_score: null } } }),
    null
  );
});

test("a cancelled audit is terminal", () => {
  assert.equal(isTerminalStatus("CANCELLED"), true);
  assert.equal(isTerminalStatus("cancelled"), true);
});

test("canCancel: only queued or running audits, once", () => {
  assert.equal(canCancel({ status: "QUEUED" }), true);
  assert.equal(canCancel({ status: "RUNNING" }), true);
  assert.equal(canCancel({ status: "RUNNING", cancel_requested: true }), false);
  assert.equal(canCancel({ status: "COMPLETED" }), false);
  assert.equal(canCancel({ status: "CANCELLED" }), false);
  assert.equal(canCancel(null), false);
});

test("isCancelling: running with a cancel requested", () => {
  assert.equal(isCancelling({ status: "RUNNING", cancel_requested: true }), true);
  assert.equal(isCancelling({ status: "RUNNING" }), false);
  // Finished its last stage before the cancel took effect.
  assert.equal(isCancelling({ status: "COMPLETED", cancel_requested: true }), false);
});

test("canDelete: anything that is not queued or running", () => {
  for (const status of ["COMPLETED", "FAILED", "CANCELLED"]) {
    assert.equal(canDelete({ status }), true, status);
  }
  assert.equal(canDelete({ status: "RUNNING" }), false);
  assert.equal(canDelete({ status: "QUEUED" }), false);
  assert.equal(canDelete(null), false);
});

test("describeStages for an audit cancelled after static analysis", () => {
  const stages = describeStages({
    status: "CANCELLED",
    stage: "CANCELLED",
    progress: 15,
    modules: modulesFlags(["behavioral"]),
  });

  const states = Object.fromEntries(stages.map((s) => [s.key, s.state]));

  assert.equal(states.INGESTION, "done");
  assert.equal(states.STATIC_ANALYSIS, "done");
  assert.equal(states.ACTIVATION_ANALYSIS, "cancelled");
  assert.equal(states.BEHAVIORAL_ANALYSIS, "skipped");
  assert.equal(states.REPORTING, "cancelled");
});

test("describeStages for an audit cancelled while queued", () => {
  const stages = describeStages({
    status: "CANCELLED",
    progress: 0,
    modules: modulesFlags(),
  });

  assert.ok(stages.every((stage) => stage.state === "cancelled"));
});

test("buildModelOptions keeps unusable folders, disabled, with the reason", () => {
  const options = buildModelOptions({
    models: [
      { name: "base", usable: true, problem: null },
      { name: "empty", usable: false, problem: "No safetensors weights." },
    ],
  });

  assert.deepEqual(options, [
    { value: "base", label: "base", disabled: false, problem: null },
    {
      value: "empty",
      label: "empty (not usable)",
      disabled: true,
      problem: "No safetensors weights.",
    },
  ]);
});

test("buildModelOptions handles a missing response", () => {
  assert.deepEqual(buildModelOptions(null), []);
  assert.deepEqual(buildModelOptions({}), []);
});
