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

export const TERMINAL_STATUSES = ["COMPLETED", "FAILED"];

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
// "done", "active", "pending", "skipped" or "failed".
export function describeStages(audit) {
  const modules = audit?.modules || {};
  const status = String(audit?.status || "").toUpperCase();
  const completed = new Set(audit?.completed_stages || []);
  const failed = status === "FAILED";
  const currentIndex = currentStageIndex(audit);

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
