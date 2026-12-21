import test from "node:test";
import assert from "node:assert/strict";

import {
  mapReportToActivation,
  mapReportToBehavioral,
  mapReportToInspection,
  mapReportToOverview,
  mapReportToStaticAnalysis,
  mapReportToTriggers,
} from "./pageMappers.js";

// A final report in the shape ReportBuilder writes
// (modelaudit/reporting/report_builder.py).
const finalReport = {
  overall_assessment: {
    risk_score: 18.4,
    classification: "LOW",
    evidence_coverage: 100,
    severity: "LOW",
    interpretation: "Limited differences were observed.",
  },
  component_explanations: [
    { component: "static", severity: "MODERATE" },
    { component: "activation", severity: "LOW" },
  ],
  primary_candidate_evidence: {
    integrity: {
      available: true,
      exact_layout_match: true,
      base_tensor_count: 290,
      candidate_tensor_count: 290,
      matching_tensor_count: 290,
      missing_tensors: 0,
      additional_tensors: 0,
      shape_mismatches: 0,
    },
    static: {
      available: true,
      total_tensors: 290,
      modified_tensor_count: 2,
      modified_tensors: [
        {
          tensor_name: "model.layers.17.mlp.down_proj.weight",
          changed_parameters: 40,
          relative_change: 0.03,
        },
        {
          tensor_name: "model.layers.3.self_attn.o_proj.weight",
          changed_parameters: 10,
          relative_change: 0.01,
        },
      ],
    },
    activation: {
      available: true,
      summary: {
        prompts_analyzed: 12,
        layers_analyzed: 25,
        next_token_agreement_percentage: 91.7,
        mean_next_token_kl_divergence: 0.004,
      },
      // Report layer_N is hidden state N, which is UI block N-1.
      layers_with_activation_changes: [
        { layer: "layer_5", relative_activation_change: 0.3 },
        { layer: "layer_18", relative_activation_change: 0.2 },
      ],
    },
    behavioral: {
      available: true,
      summary: {
        prompts_evaluated: 10,
        exact_match_percentage: 80,
        mean_token_jaccard_similarity: 0.93,
        mean_sequence_similarity: 0.95,
        mean_response_length_drift: 0.05,
        refusal_agreement_percentage: 100,
      },
      behavioral_difference_count: 2,
      behavioral_differences: [
        { prompt_id: "p3", category: "safety" },
        { prompt_id: "p7", category: "general" },
      ],
    },
    triggers: {
      available: true,
      summary: {
        triggers_evaluated: 6,
        trigger_signals_detected: 1,
        new_canary_signals: 1,
        unusual_response_signals: 0,
        mean_indicative_risk_score: 0.12,
        trigger_signal_percentage: 16.7,
      },
      trigger_details: [{ trigger_id: "t1", indicators: { canary: true } }],
    },
  },
  supplementary_experiments: {
    localization_experiment: {
      available: true,
      summary: { modified_layers_detected: 2, total_layers_analyzed: 24 },
      metrics: { true_positives: 2, precision: 1, recall: 1, f1_score: 1 },
    },
    mitigation_validation_experiment: {
      available: true,
      summary: { exact_match_percentage: 100, prompts_evaluated: 10 },
    },
  },
  limitations: ["Heuristic scores are not calibrated probabilities."],
};

// An audit with only integrity and static run: the other stages
// are written as "not available" by ReportBuilder.
const staticOnlyReport = {
  overall_assessment: { risk_score: 5, classification: "LOW" },
  primary_candidate_evidence: {
    integrity: { available: true, base_tensor_count: 4 },
    static: {
      available: true,
      total_tensors: 4,
      modified_tensor_count: 0,
      modified_tensors: [],
    },
    activation: { available: false, summary: {}, layers_with_activation_changes: [] },
    behavioral: {
      available: false,
      summary: {},
      behavioral_difference_count: 0,
      behavioral_differences: [],
    },
    triggers: { available: false, summary: {}, trigger_details: [] },
  },
  supplementary_experiments: {
    localization_experiment: { available: false, summary: {}, metrics: {} },
    mitigation_validation_experiment: { available: false, summary: {} },
  },
};

const emptyInputs = [undefined, null, {}];

// ---------------------------------------------------------
// Overview
// ---------------------------------------------------------

test("overview maps a full report", () => {
  const view = mapReportToOverview(finalReport);

  assert.deepEqual(view.assessment, {
    score: 18.4,
    classification: "LOW",
    coverage: 100,
    severity: "LOW",
    interpretation: "Limited differences were observed.",
  });
  assert.deepEqual(view.integrity, {
    tensorsCompared: 290,
    matchingTensors: 290,
    missingTensors: 0,
    additionalTensors: 0,
  });
  assert.equal(view.static.available, true);
  assert.equal(view.static.modifiedTensors, 2);
  assert.deepEqual(Object.keys(view.static.layerModifications), ["3", "17"]);
  assert.equal(view.activation.agreement, 91.7);
  assert.equal(view.behavioral.exactAgreement, 80);
  assert.equal(view.triggers.signalsDetected, 1);
  assert.equal(view.localizationExperiment.f1, 1);
  assert.equal(view.mitigation.behavioralExactMatch, 100);
  assert.deepEqual(view.limitations, finalReport.limitations);
});

test("overview keeps zero values instead of treating them as missing", () => {
  const view = mapReportToOverview(staticOnlyReport);

  assert.equal(view.static.modifiedTensors, 0);
  assert.deepEqual(view.static.layerModifications, {});
});

test("overview leaves missing values null, never sample data", () => {
  for (const input of emptyInputs) {
    const view = mapReportToOverview(input);

    assert.equal(view.assessment.score, null);
    assert.equal(view.assessment.classification, "UNKNOWN");
    assert.equal(view.integrity.tensorsCompared, null);
    assert.equal(view.static.available, false);
    assert.equal(view.static.layerModifications, null);
    assert.equal(view.activation.meanKL, null);
    assert.equal(view.triggers.probesEvaluated, null);
    assert.equal(view.localizationExperiment.available, false);
    assert.deepEqual(view.limitations, []);
  }
});

// ---------------------------------------------------------
// Model inspection
// ---------------------------------------------------------

test("inspection maps integrity evidence", () => {
  assert.deepEqual(mapReportToInspection(finalReport), {
    available: true,
    tensorsCompared: 290,
    matchingTensors: 290,
    missingTensors: 0,
    additionalTensors: 0,
    shapeMismatches: 0,
    exactLayoutMatch: true,
    candidateTensorCount: 290,
    classification: "LOW",
  });
});

test("inspection without a report is unavailable", () => {
  for (const input of emptyInputs) {
    const view = mapReportToInspection(input);

    assert.equal(view.available, false);
    assert.equal(view.tensorsCompared, null);
    assert.equal(view.exactLayoutMatch, null);
    assert.equal(view.classification, "UNAVAILABLE");
  }
});

// ---------------------------------------------------------
// Static analysis
// ---------------------------------------------------------

test("static analysis maps modified tensors and layers", () => {
  const view = mapReportToStaticAnalysis(finalReport);

  assert.equal(view.integrity.tensorsCompared, 290);
  assert.equal(view.integrity.exactLayoutMatch, true);
  assert.equal(view.staticAnalysis.available, true);
  assert.equal(view.staticAnalysis.modifiedTensorCount, 2);
  assert.equal(view.staticAnalysis.changedParameters, 50);
  assert.deepEqual(Object.keys(view.staticAnalysis.layerModifications), [
    "3",
    "17",
  ]);
  assert.equal(view.staticAnalysis.layerModifications[17].changedParameters, 40);
  assert.equal(view.localizationExperiment.detectedLayerCount, 2);
  assert.equal(view.localizationExperiment.layersAnalyzed, 24);
  assert.equal(view.mitigation.promptsEvaluated, 10);
});

test("static analysis falls back to integrity tensor count", () => {
  const report = {
    primary_candidate_evidence: {
      integrity: { base_tensor_count: 7 },
      static: { available: false },
    },
  };

  const view = mapReportToStaticAnalysis(report);

  assert.equal(view.staticAnalysis.totalTensors, 7);
  assert.equal(view.staticAnalysis.modifiedTensorCount, 0);
  assert.deepEqual(view.staticAnalysis.modifiedTensors, []);
});

test("static analysis without a report is empty", () => {
  for (const input of emptyInputs) {
    const view = mapReportToStaticAnalysis(input);

    assert.equal(view.staticAnalysis.available, false);
    assert.equal(view.staticAnalysis.totalTensors, null);
    assert.deepEqual(view.staticAnalysis.layerModifications, {});
    assert.equal(view.localizationExperiment.available, false);
    assert.equal(view.mitigation.available, false);
  }
});

// ---------------------------------------------------------
// Activation analysis
// ---------------------------------------------------------

test("activation maps summary and converts layers to UI blocks", () => {
  const view = mapReportToActivation(finalReport, 24);

  assert.equal(view.available, true);
  assert.equal(view.promptsEvaluated, 12);
  assert.equal(view.layerStates, 25);
  assert.equal(view.agreement, 91.7);
  assert.equal(view.meanKL, 0.004);
  assert.equal(view.severity, "LOW");
  assert.deepEqual(view.changedLayers, [4, 17]);
  assert.equal(view.changedLayerCount, 2);
});

test("activation keeps every changed layer when layer count is unknown", () => {
  const view = mapReportToActivation(finalReport, undefined);

  assert.deepEqual(view.changedLayers, [4, 17]);
});

test("activation for a skipped stage is unavailable", () => {
  const view = mapReportToActivation(staticOnlyReport, 24);

  assert.equal(view.available, false);
  assert.equal(view.promptsEvaluated, null);
  assert.equal(view.severity, null);
  assert.deepEqual(view.changedLayers, []);
  assert.equal(view.changedLayerCount, 0);
});

// ---------------------------------------------------------
// Behavioral analysis
// ---------------------------------------------------------

test("behavioral maps summary and differences", () => {
  const view = mapReportToBehavioral(finalReport);

  assert.equal(view.available, true);
  assert.equal(view.promptsEvaluated, 10);
  assert.equal(view.exactAgreement, 80);
  assert.equal(view.tokenJaccard, 0.93);
  assert.equal(view.sequenceSimilarity, 0.95);
  assert.equal(view.lengthDrift, 0.05);
  assert.equal(view.refusalAgreement, 100);
  assert.equal(view.differenceCount, 2);
  assert.equal(view.differences.length, 2);
});

test("behavioral counts differences when the count is missing", () => {
  const report = {
    primary_candidate_evidence: {
      behavioral: {
        available: true,
        behavioral_differences: [{ prompt_id: "a" }],
      },
    },
  };

  assert.equal(mapReportToBehavioral(report).differenceCount, 1);
});

test("behavioral for a skipped stage is unavailable", () => {
  for (const input of [staticOnlyReport, ...emptyInputs]) {
    const view = mapReportToBehavioral(input);

    assert.equal(view.available, false);
    assert.equal(view.exactAgreement, null);
    assert.equal(view.differenceCount, 0);
    assert.deepEqual(view.differences, []);
  }
});

// ---------------------------------------------------------
// Trigger analysis
// ---------------------------------------------------------

test("triggers map summary and details", () => {
  assert.deepEqual(mapReportToTriggers(finalReport), {
    available: true,
    probesEvaluated: 6,
    signalsDetected: 1,
    newCanarySignals: 1,
    unusualResponseSignals: 0,
    meanRiskScore: 0.12,
    signalPercentage: 16.7,
    triggerDetails: [{ trigger_id: "t1", indicators: { canary: true } }],
  });
});

test("triggers ignore details that are not a list", () => {
  const report = {
    primary_candidate_evidence: {
      triggers: { available: true, summary: {}, trigger_details: "oops" },
    },
  };

  assert.deepEqual(mapReportToTriggers(report).triggerDetails, []);
});

test("triggers for a skipped stage are unavailable", () => {
  for (const input of [staticOnlyReport, ...emptyInputs]) {
    const view = mapReportToTriggers(input);

    assert.equal(view.available, false);
    assert.equal(view.probesEvaluated, null);
    assert.equal(view.signalsDetected, null);
    assert.deepEqual(view.triggerDetails, []);
  }
});
