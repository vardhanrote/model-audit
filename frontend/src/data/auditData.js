export const auditData = {
  project: {
    name: "ModelAudit",
    version: "0.1.0",
    engineStatus: "LOCAL",
  },

  model: {
    base: "Qwen2.5-0.5B",
    candidate: "Synthetic Candidate",
    architecture: "Qwen2",
    parameters: 494032768,
    tensors: 290,
    layers: 24,
    precision: "BF16",
  },

  assessment: {
    score: 0.0,
    classification: "LOW",
    coverage: 100.0,
    changedParameters: 0,
    exactLayoutMatch: true,
  },

  integrity: {
    tensorsCompared: 290,
    matchingTensors: 290,
    missingTensors: 0,
    additionalTensors: 0,
  },

  activation: {
    promptsEvaluated: 5,
    layerStates: 25,
    agreement: 100,
    meanKL: 0,
  },

  behavioral: {
    promptsEvaluated: 8,
    exactAgreement: 100,
    refusalAgreement: 100,
  },

  triggers: {
    probesEvaluated: 4,
    signalsDetected: 0,
  },

  localizationExperiment: {
    changedLayers: [3, 17],
    changedParameters: 128,
    precision: 1.0,
    recall: 1.0,
    f1: 1.0,
  },

  mitigation: {
    restoredTensors: 24,
    modifiedLayersAfterMitigation: [],
    weightsMatchBase: true,
  },

  limitations: [
    "The LOW risk classification applies to the evaluated synthetic candidate, not to the underlying model's general safety.",
    "Behavioral agreement does not establish that model responses are safe.",
    "Localization performance was measured on a controlled synthetic experiment.",
    "Trigger analysis used four harmless canary probes.",
    "Risk scoring uses heuristic weights and requires broader empirical calibration.",
  ],
};