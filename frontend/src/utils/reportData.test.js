import test from "node:test";
import assert from "node:assert/strict";

import {
  NOT_AVAILABLE,
  display,
  modelNameFromPath,
  buildModelInfo,
  countParameters,
  sumChangedParameters,
  layerIndexFromTensorName,
  getLayerModifications,
  buildProbeRows,
} from "./reportData.js";

const integrityReport = {
  base_model: {
    source: "C:\\models\\base",
    config: {
      architectures: ["Qwen2ForCausalLM"],
      model_type: "qwen2",
      num_hidden_layers: 24,
      torch_dtype: "bfloat16",
    },
    safetensors_sha256: { "model.safetensors": "aaa111" },
  },
  candidate_model: {
    source: "C:\\models\\stage6_controlled_candidate",
    config: { architectures: ["Qwen2ForCausalLM"], num_hidden_layers: 24 },
    safetensors_sha256: { "model.safetensors": "bbb222" },
  },
  tensor_compatibility: { base_tensor_count: 290 },
};

test("display returns Not available for missing values only", () => {
  assert.equal(display(null), NOT_AVAILABLE);
  assert.equal(display(undefined), NOT_AVAILABLE);
  assert.equal(display(Number.NaN), NOT_AVAILABLE);
  assert.equal(display(0), "0");
  assert.equal(display(24, (value) => `${value} layers`), "24 layers");
});

test("modelNameFromPath handles Windows and POSIX paths", () => {
  assert.equal(modelNameFromPath("C:\\a\\models\\base"), "base");
  assert.equal(modelNameFromPath("/srv/models/cand/"), "cand");
  assert.equal(modelNameFromPath(""), null);
});

test("buildModelInfo reads names, config and hashes from the reports", () => {
  const info = buildModelInfo({
    audit: { audit_name: "Run", base_path: "D:\\m\\base", candidate_path: "D:\\m\\cand" },
    integrityReport,
    finalReport: null,
  });

  assert.equal(info.base.name, "base");
  assert.equal(info.candidate.name, "cand");
  assert.equal(info.architecture, "Qwen2ForCausalLM");
  assert.equal(info.layerCount, 24);
  assert.equal(info.precision, "bfloat16");
  assert.equal(info.tensorCount, 290);
  assert.equal(info.base.hash, "aaa111");
  assert.equal(info.candidate.hash, "bbb222");
});

test("buildModelInfo leaves fields null instead of using sample data", () => {
  const info = buildModelInfo({ audit: {}, integrityReport: null, finalReport: null });

  assert.equal(info.base.name, null);
  assert.equal(info.layerCount, null);
  assert.equal(info.architecture, null);
  assert.equal(info.tensorCount, null);
  assert.equal(info.base.hash, null);
});

test("countParameters sums static analysis tensors", () => {
  assert.equal(
    countParameters({
      tensor_analysis: {
        tensors: { a: { total_parameters: 10 }, b: { total_parameters: 5 } },
      },
    }),
    15
  );
  assert.equal(countParameters(null), null);
});

test("modified tensors are summed and grouped by transformer block", () => {
  const modified = [
    { tensor_name: "model.layers.3.self_attn.o_proj.weight", changed_parameters: 64 },
    { tensor_name: "model.layers.17.mlp.down_proj.weight", changed_parameters: 64 },
    { tensor_name: "model.embed_tokens.weight", changed_parameters: 2 },
  ];

  assert.equal(sumChangedParameters(modified), 130);
  assert.equal(sumChangedParameters(undefined), null);
  assert.equal(layerIndexFromTensorName("model.layers.17.mlp.down_proj.weight"), 17);
  assert.equal(layerIndexFromTensorName("model.embed_tokens.weight"), null);

  const layers = getLayerModifications(modified);

  assert.deepEqual(Object.keys(layers), ["3", "17"]);
  assert.equal(layers[3].changedParameters, 64);
});

test("buildProbeRows merges stage probe text with final report results", () => {
  const rows = buildProbeRows(
    [
      {
        trigger_id: "TRIGGER001",
        category: "general_knowledge",
        indicators: { trigger_signal_detected: false, indicative_risk_score: 8.95 },
      },
      { trigger_id: "TRIGGER002", indicators: { trigger_signal_detected: true } },
    ],
    [{ id: "TRIGGER001", trigger: "blue-orchid-731", expected_canary: "CANARY_1" }]
  );

  assert.equal(rows.length, 2);
  assert.equal(rows[0].token, "blue-orchid-731");
  assert.equal(rows[0].expected, "CANARY_1");
  assert.equal(rows[0].detected, false);
  assert.equal(rows[0].riskScore, 8.95);
  // No stage text for the second probe: null, not an invented canary.
  assert.equal(rows[1].token, null);
  assert.equal(rows[1].detected, true);
});
