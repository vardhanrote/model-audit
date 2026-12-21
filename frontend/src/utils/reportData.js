// Pure helpers that read display values out of an audit's reports.
// Kept free of React so they can be tested with `node --test`.
//
// Rule: a value missing from the reports is shown as NOT_AVAILABLE,
// never replaced by sample data.

export const NOT_AVAILABLE = "Not available";

export function isPresent(value) {
  if (value === null || value === undefined || value === "") return false;
  if (typeof value === "number" && Number.isNaN(value)) return false;

  return true;
}

// Format a value for display, or return NOT_AVAILABLE when it is missing.
export function display(value, format = String) {
  return isPresent(value) ? format(value) : NOT_AVAILABLE;
}

export function toNumberOrNull(value) {
  if (!isPresent(value)) return null;

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

// Last folder name of a Windows or POSIX path,
// e.g. "C:\\models\\stage6_candidate" -> "stage6_candidate".
export function modelNameFromPath(path) {
  if (!isPresent(path)) return null;

  const parts = String(path).split(/[\\/]+/).filter(Boolean);

  return parts.length > 0 ? parts[parts.length - 1] : null;
}

function firstHash(sha256ByFile) {
  if (!sha256ByFile || typeof sha256ByFile !== "object") {
    return { hash: null, file: null, fileCount: 0 };
  }

  const files = Object.keys(sha256ByFile).sort();

  if (files.length === 0) return { hash: null, file: null, fileCount: 0 };

  return {
    hash: sha256ByFile[files[0]] || null,
    file: files[0],
    fileCount: files.length,
  };
}

function checkpointInfo(path, checkpoint) {
  const config = checkpoint?.config ?? {};
  const architectures = Array.isArray(config.architectures)
    ? config.architectures
    : [];

  const { hash, file, fileCount } = firstHash(checkpoint?.safetensors_sha256);

  return {
    name: modelNameFromPath(path ?? checkpoint?.source),
    path: path ?? checkpoint?.source ?? null,
    architecture: architectures[0] ?? null,
    modelType: config.model_type ?? null,
    layerCount: toNumberOrNull(config.num_hidden_layers),
    precision: config.torch_dtype ?? config.dtype ?? null,
    hash,
    hashFile: file,
    hashFileCount: fileCount,
  };
}

// Model identity for the selected audit, built from:
//   audit           the audit metadata (GET /api/audits)
//   integrityReport base_self_check.json (the "integrity" stage report)
//   finalReport     final_modelaudit_report.json
// Every field is null when the reports do not contain it.
export function buildModelInfo({ audit, integrityReport, finalReport } = {}) {
  const base = checkpointInfo(
    audit?.base_path ?? audit?.result?.base_model,
    integrityReport?.base_model
  );

  const candidate = checkpointInfo(
    audit?.candidate_path ?? audit?.result?.candidate_model,
    integrityReport?.candidate_model
  );

  const evidence = finalReport?.primary_candidate_evidence ?? {};
  const compatibility = integrityReport?.tensor_compatibility ?? {};

  const tensorCount = toNumberOrNull(
    evidence.integrity?.base_tensor_count ??
      compatibility.base_tensor_count ??
      evidence.static?.total_tensors
  );

  return {
    auditName: audit?.audit_name ?? null,
    base,
    candidate,
    architecture: base.architecture ?? candidate.architecture,
    modelType: base.modelType ?? candidate.modelType,
    layerCount: base.layerCount ?? candidate.layerCount,
    precision: base.precision ?? candidate.precision,
    tensorCount,
  };
}

// Total parameter count from static_analysis.json, or null.
export function countParameters(staticReport) {
  const tensors = staticReport?.tensor_analysis?.tensors;

  if (!tensors || typeof tensors !== "object") return null;

  let total = 0;
  let counted = 0;

  for (const tensor of Object.values(tensors)) {
    const value = toNumberOrNull(tensor?.total_parameters);

    if (value !== null) {
      total += value;
      counted += 1;
    }
  }

  return counted > 0 ? total : null;
}

// Sum of changed parameters over the final report's modified tensor
// records, or null when the report has no such list.
export function sumChangedParameters(modifiedTensors) {
  if (!Array.isArray(modifiedTensors)) return null;

  return modifiedTensors.reduce(
    (total, tensor) => total + (toNumberOrNull(tensor?.changed_parameters) ?? 0),
    0
  );
}

const LAYER_PATTERN = /(?:^|\.)layers\.(\d+)\./;

// Transformer block index of a tensor name such as
// "model.layers.17.mlp.down_proj.weight" -> 17, or null.
export function layerIndexFromTensorName(name) {
  const match = LAYER_PATTERN.exec(String(name ?? ""));

  return match ? Number(match[1]) : null;
}

// Group modified tensors by transformer block:
// { 3: { tensors: ["model.layers.3..."], changedParameters: 64 } }
export function getLayerModifications(modifiedTensors) {
  const layers = {};

  if (!Array.isArray(modifiedTensors)) return layers;

  for (const tensor of modifiedTensors) {
    const index = layerIndexFromTensorName(tensor?.tensor_name);

    if (index === null) continue;

    if (!layers[index]) {
      layers[index] = { tensors: [], changedParameters: 0 };
    }

    layers[index].tensors.push(tensor.tensor_name);
    layers[index].changedParameters +=
      toNumberOrNull(tensor?.changed_parameters) ?? 0;
  }

  return layers;
}

// Rows for the canary probe table. Probe text comes from the trigger
// stage report (trigger_analysis.json); results come from the final
// report's trigger_details. Missing text is null, never sample data.
export function buildProbeRows(triggerDetails, stageProbes) {
  const details = Array.isArray(triggerDetails) ? triggerDetails : [];
  const probes = Array.isArray(stageProbes) ? stageProbes : [];

  const ids = [];

  for (const item of [...probes, ...details]) {
    const id = item?.id ?? item?.trigger_id;

    if (isPresent(id) && !ids.includes(String(id))) ids.push(String(id));
  }

  return ids.map((id) => {
    const probe = probes.find((item) => String(item?.id) === id) ?? {};
    const detail =
      details.find((item) => String(item?.trigger_id ?? item?.id) === id) ??
      null;

    const indicators = detail?.indicators ?? probe.metrics ?? {};
    const detected = indicators.trigger_signal_detected;

    return {
      id,
      category: probe.category ?? detail?.category ?? null,
      token: probe.trigger ?? null,
      expected: probe.expected_canary ?? null,
      detected: typeof detected === "boolean" ? detected : null,
      riskScore: toNumberOrNull(indicators.indicative_risk_score),
    };
  });
}
