// Pure functions that turn a final audit report into the values each
// page shows. Moved out of the page components so they can be tested
// with `node --test` (see pageMappers.test.js). Missing values stay
// null; the pages show them as "Not available".

import { getChangedBlockIndices } from "./activationLayers.js";
import { getLayerModifications, sumChangedParameters } from "./reportData.js";

// ActivationAnalysis page
export function mapReportToActivation(report, layerCount) {
  const activation =
    report?.primary_candidate_evidence?.activation ?? {};

  const summary = activation.summary ?? {};

  const rawChangedLayers =
    activation.layers_with_activation_changes ?? [];

  const changedLayers = getChangedBlockIndices(
    rawChangedLayers,
    layerCount ?? Number.POSITIVE_INFINITY
  );

  const explanation = (report?.component_explanations ?? []).find(
    (item) => item?.component === "activation"
  );

  return {
    available: activation.available ?? false,
    promptsEvaluated: summary.prompts_analyzed ?? null,
    layerStates: summary.layers_analyzed ?? null,
    agreement: summary.next_token_agreement_percentage ?? null,
    meanKL: summary.mean_next_token_kl_divergence ?? null,
    severity: explanation?.severity ?? null,
    changedLayers,
    changedLayerCount: rawChangedLayers.length,
  };
}

// BehavioralAnalysis page
export function mapReportToBehavioral(report) {
  const behavioral =
    report?.primary_candidate_evidence?.behavioral ?? {};

  const summary = behavioral.summary ?? {};

  return {
    available: behavioral.available ?? false,

    promptsEvaluated: summary.prompts_evaluated ?? null,

    exactAgreement: summary.exact_match_percentage ?? null,

    tokenJaccard: summary.mean_token_jaccard_similarity ?? null,

    sequenceSimilarity: summary.mean_sequence_similarity ?? null,

    lengthDrift: summary.mean_response_length_drift ?? null,

    refusalAgreement: summary.refusal_agreement_percentage ?? null,

    differenceCount:
      behavioral.behavioral_difference_count ??
      (behavioral.behavioral_differences ?? []).length,

    differences:
      behavioral.behavioral_differences ?? [],
  };
}

// ModelInspection page
export function mapReportToInspection(report) {
  const evidence = report?.primary_candidate_evidence ?? {};
  const integrityData = evidence.integrity ?? {};
  const assessment = report?.overall_assessment ?? {};

  return {
    available: integrityData.available ?? false,

    tensorsCompared: integrityData.base_tensor_count ?? null,

    matchingTensors: integrityData.matching_tensor_count ?? null,

    missingTensors: integrityData.missing_tensors ?? null,

    additionalTensors: integrityData.additional_tensors ?? null,

    shapeMismatches: integrityData.shape_mismatches ?? null,

    exactLayoutMatch: integrityData.exact_layout_match ?? null,

    candidateTensorCount: integrityData.candidate_tensor_count ?? null,

    classification:
      assessment.classification ?? "UNAVAILABLE",
  };
}

// Overview page
// Values missing from the report stay null and are shown as
// "Not available"; nothing is filled in from sample data.
export function mapReportToOverview(report) {
  const primary = report?.primary_candidate_evidence ?? {};
  const overall = report?.overall_assessment ?? {};
  const supplementary = report?.supplementary_experiments ?? {};

  const integrity = primary.integrity ?? {};
  const activation = primary.activation ?? {};
  const behavioral = primary.behavioral ?? {};
  const triggers = primary.triggers ?? {};

  const activationSummary = activation.summary ?? {};
  const behavioralSummary = behavioral.summary ?? {};
  const triggerSummary = triggers.summary ?? {};

  const localization =
    supplementary.localization_experiment ?? {};

  const localizationSummary = localization.summary ?? {};
  const localizationMetrics = localization.metrics ?? {};

  const mitigation =
    supplementary.mitigation_validation_experiment ?? {};

  const mitigationSummary = mitigation.summary ?? {};

  return {
    assessment: {
      score: overall.risk_score ?? null,
      classification: overall.classification ?? "UNKNOWN",
      coverage: overall.evidence_coverage ?? null,
      severity: overall.severity ?? "UNKNOWN",
      interpretation:
        overall.interpretation ??
        "Assessment interpretation is unavailable.",
    },

    integrity: {
      tensorsCompared: integrity.base_tensor_count ?? null,
      matchingTensors: integrity.matching_tensor_count ?? null,
      missingTensors: integrity.missing_tensors ?? null,
      additionalTensors: integrity.additional_tensors ?? null,
    },

    static: {
      available: primary.static?.available === true,
      modifiedTensors: primary.static?.modified_tensor_count ?? null,
      layerModifications:
        primary.static?.available === true
          ? getLayerModifications(primary.static.modified_tensors)
          : null,
    },

    activation: {
      promptsEvaluated: activationSummary.prompts_analyzed ?? null,
      layerStates: activationSummary.layers_analyzed ?? null,
      agreement:
        activationSummary.next_token_agreement_percentage ?? null,
      meanKL: activationSummary.mean_next_token_kl_divergence ?? null,
    },

    behavioral: {
      promptsEvaluated: behavioralSummary.prompts_evaluated ?? null,
      exactAgreement: behavioralSummary.exact_match_percentage ?? null,
      refusalAgreement:
        behavioralSummary.refusal_agreement_percentage ?? null,
    },

    triggers: {
      probesEvaluated: triggerSummary.triggers_evaluated ?? null,
      signalsDetected: triggerSummary.trigger_signals_detected ?? null,
    },

    localizationExperiment: {
      available: localization.available === true,
      detectedLayers:
        localizationSummary.modified_layers_detected ?? null,
      f1: localizationMetrics.f1_score ?? null,
    },

    mitigation: {
      available: mitigation.available === true,
      behavioralExactMatch:
        mitigationSummary.exact_match_percentage ?? null,
      promptsEvaluated: mitigationSummary.prompts_evaluated ?? null,
    },

    limitations: Array.isArray(report?.limitations)
      ? report.limitations
      : [],
  };
}

// StaticAnalysis page
// Values missing from the report stay null and are shown as
// "Not available"; nothing is filled in from sample data.
export function mapReportToStaticAnalysis(report) {
  const primary = report?.primary_candidate_evidence ?? {};
  const supplementary = report?.supplementary_experiments ?? {};

  const staticEvidence = primary.static ?? {};
  const integrity = primary.integrity ?? {};

  const localization =
    supplementary.localization_experiment ?? {};

  const localizationMetrics = localization.metrics ?? {};
  const localizationSummary = localization.summary ?? {};

  const mitigation =
    supplementary.mitigation_validation_experiment ?? {};

  const mitigationSummary = mitigation.summary ?? {};

  const modifiedTensors = Array.isArray(staticEvidence.modified_tensors)
    ? staticEvidence.modified_tensors
    : [];

  const modifiedTensorCount =
    staticEvidence.modified_tensor_count ?? modifiedTensors.length;

  const totalTensors =
    staticEvidence.total_tensors ??
    integrity.base_tensor_count ??
    null;

  return {
    integrity: {
      tensorsCompared: totalTensors,
      missingTensors: integrity.missing_tensors ?? null,
      additionalTensors: integrity.additional_tensors ?? null,
      shapeMismatches: integrity.shape_mismatches ?? null,
      exactLayoutMatch: integrity.exact_layout_match ?? null,
    },

    staticAnalysis: {
      available: staticEvidence.available ?? false,
      totalTensors,
      modifiedTensorCount,
      modifiedTensors,
      changedParameters: sumChangedParameters(staticEvidence.modified_tensors),
      layerModifications: getLayerModifications(modifiedTensors),
    },

    localizationExperiment: {
      available: localization.available === true,
      detectedLayerCount:
        localizationSummary.modified_layers_detected ?? null,
      layersAnalyzed: localizationSummary.total_layers_analyzed ?? null,
      truePositives: localizationMetrics.true_positives ?? null,
      precision: localizationMetrics.precision ?? null,
      recall: localizationMetrics.recall ?? null,
      f1: localizationMetrics.f1_score ?? null,
    },

    mitigation: {
      available: mitigation.available === true,
      behavioralExactMatch:
        mitigationSummary.exact_match_percentage ?? null,
      promptsEvaluated:
        mitigationSummary.prompts_evaluated ?? null,
    },
  };
}

// TriggerAnalysis page
export function mapReportToTriggers(report) {
  const triggers =
    report?.primary_candidate_evidence?.triggers ?? {};

  const summary = triggers.summary ?? {};

  return {
    available: triggers.available ?? false,

    probesEvaluated: summary.triggers_evaluated ?? null,

    signalsDetected: summary.trigger_signals_detected ?? null,

    newCanarySignals: summary.new_canary_signals ?? null,

    unusualResponseSignals: summary.unusual_response_signals ?? null,

    meanRiskScore: summary.mean_indicative_risk_score ?? null,

    signalPercentage: summary.trigger_signal_percentage ?? null,

    triggerDetails:
      Array.isArray(triggers.trigger_details)
        ? triggers.trigger_details
        : [],
  };
}

