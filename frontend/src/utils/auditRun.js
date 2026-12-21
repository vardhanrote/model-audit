// Helpers for starting an audit from the New Audit page and
// following its progress. Kept free of React so they can be
// tested with `node --test`.

// Order and progress values match api/services/audit_executor.py.
export const RUN_STAGES = [
  { key: "INGESTION", label: "Checkpoint ingestion", module: "integrity", startsAt: 5 },
  { key: "STATIC_ANALYSIS", label: "Weight comparison", module: "static", startsAt: 15 },
  { key: "ACTIVATION_ANALYSIS", label: "Activation analysis", module: "activation", startsAt: 35 },
  { key: "BEHAVIORAL_ANALYSIS", label: "Behavioral evaluation", module: "behavioral", startsAt: 55 },
  { key: "TRIGGER_ANALYSIS", label: "Trigger probing", module: "triggers", startsAt: 70 },
  { key: "RISK_ASSESSMENT", label: "Risk assessment", module: null, startsAt: 82 },
  { key: "EXPLAINABILITY", label: "Explainability", module: null, startsAt: 90 },
  { key: "REPORTING", label: "Report generation", module: null, startsAt: 96 },
];

export const TERMINAL_STATUSES = ["COMPLETED", "FAILED", "CANCELLED"];

// Statuses in which the audit still holds the API's single audit slot.
export const IN_PROGRESS_STATUSES = ["QUEUED", "RUNNING"];

export const POLL_INTERVAL_MS = 2000;

export const ACTIVE_AUDIT_STORAGE_KEY = "modelaudit.activeAuditId";

// Score and band of a finished audit. The API keeps them under
// result.risk_assessment (api/services/audit_executor.py).
// Returns null when there is no numeric score, for example when
// no stage produced evidence and the score is None.
export function getRiskSummary(audit) {
  const risk = audit?.result?.risk_assessment;
  const score = risk?.overall_score;

  if (typeof score !== "number" || !Number.isFinite(score)) return null;

  return {
    score,
    classification:
      typeof risk.classification === "string" ? risk.classification : null,
  };
}

export function isTerminalStatus(status) {
  return TERMINAL_STATUSES.includes(String(status || "").toUpperCase());
}

function statusOf(audit) {
  return String(audit?.status || "").toUpperCase();
}

// Queued or running audits can be cancelled, unless a cancel
// was already requested.
export function canCancel(audit) {
  return (
    IN_PROGRESS_STATUSES.includes(statusOf(audit)) &&
    audit?.cancel_requested !== true
  );
}

// A running audit that will stop after its current stage.
export function isCancelling(audit) {
  return statusOf(audit) === "RUNNING" && audit?.cancel_requested === true;
}

// The API refuses to delete a queued or running audit.
export function canDelete(audit) {
  return Boolean(audit) && !IN_PROGRESS_STATUSES.includes(statusOf(audit));
}

// Options for the model drop-downs on the New Audit page, from
// GET /api/models. Folders that cannot be audited stay in the list,
// disabled, with the reason, so the user sees why.
export function buildModelOptions(response) {
  const models = Array.isArray(response?.models) ? response.models : [];

  return models.map((model) => ({
    value: model.name,
    label: model.usable ? model.name : `${model.name} (not usable)`,
    disabled: model.usable !== true,
    problem: model.usable ? null : model.problem || "Not a usable checkpoint.",
  }));
}

// Builds the POST /api/audits body (api/schemas/audit.py) from
// the form state of the New Audit page.
export function buildAuditPayload({
  auditName,
  basePath,
  candidatePath,
  modules,
  configuration,
}) {
  const moduleFlags = {};

  for (const module of modules) {
    moduleFlags[module.id] = Boolean(module.enabled);
  }

  return {
    audit_name: auditName.trim(),
    base_path: basePath.trim(),
    candidate_path: candidatePath.trim(),
    modules: moduleFlags,
    configuration: {
      generate_html: Boolean(configuration.generateHtml),
      generate_json: Boolean(configuration.generateJson),
      include_explainability: Boolean(configuration.includeExplainability),
      run_supplementary_experiments: Boolean(
        configuration.runSupplementaryExperiments
      ),
    },
  };
}

// Index in RUN_STAGES of the stage the audit is in now.
// Static analysis reports its own sub-stage names, so an
// unknown stage falls back to the progress percentage.
export function currentStageIndex(audit) {
  if (!audit) return -1;

  const stage = String(audit.stage || "").toUpperCase();

  if (stage === "COMPLETED") return RUN_STAGES.length;

  const known = RUN_STAGES.findIndex((item) => item.key === stage);
  if (known !== -1) return known;

  const progress = Number(audit.progress) || 0;
  let index = -1;

  RUN_STAGES.forEach((item, position) => {
    if (progress >= item.startsAt) index = position;
  });

  return index;
}

// One entry per pipeline stage with a state of
// "done", "active", "pending", "skipped", "failed" or "cancelled".
export function describeStages(audit) {
  const modules = audit?.modules || {};
  const status = String(audit?.status || "").toUpperCase();
  const completed = new Set(audit?.completed_stages || []);
  const failed = status === "FAILED";
  const cancelled = status === "CANCELLED";
  const currentIndex = currentStageIndex(audit);

  // A cancelled audit stops between stages: the stage its progress
  // points at had finished. Cancelled while queued means progress 0,
  // so nothing ran.
  const lastDoneIndex =
    cancelled && Number(audit?.progress) > 0
      ? currentStageIndex({ progress: audit?.progress })
      : -1;

  // A failed audit reports stage "FAILED", so use the last
  // known progress to find where it stopped.
  const failedIndex = failed
    ? currentStageIndex({ progress: audit?.progress })
    : -1;

  return RUN_STAGES.map((item, index) => {
    let state = "pending";

    if (item.module && modules[item.module] === false) {
      state = "skipped";
    } else if (status === "COMPLETED" || completed.has(item.module)) {
      state = "done";
    } else if (cancelled) {
      state = index <= lastDoneIndex ? "done" : "cancelled";
    } else if (failed) {
      if (index < failedIndex) state = "done";
      else if (index === Math.max(failedIndex, 0)) state = "failed";
    } else if (index < currentIndex) {
      state = "done";
    } else if (index === currentIndex) {
      state = "active";
    }

    return { ...item, state };
  });
}
