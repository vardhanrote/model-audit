// Pure helpers for choosing which audit the analysis pages show.
// Kept free of React so they can be tested with `node --test`.

export const SELECTED_AUDIT_STORAGE_KEY = "modelaudit.selectedAuditId";

// Query string parameter that links to a specific audit,
// e.g. /activation-analysis?audit=<uuid>
export const AUDIT_QUERY_PARAM = "audit";

function normalizeStatus(status) {
  return String(status || "").toUpperCase();
}

function byNewestFirst(a, b) {
  return String(b?.created_at || "").localeCompare(String(a?.created_at || ""));
}

// Choose the audit to display.
// 1. The preferred id (from the URL or the last selection), if it still exists.
// 2. Otherwise the newest COMPLETED audit.
// 3. Otherwise null (no completed audit yet).
export function pickAudit(audits, preferredId) {
  const list = Array.isArray(audits) ? audits : [];

  if (preferredId) {
    const preferred = list.find((audit) => audit?.audit_id === preferredId);

    if (preferred) return preferred;
  }

  const completed = list
    .filter((audit) => normalizeStatus(audit?.status) === "COMPLETED")
    .sort(byNewestFirst);

  return completed[0] || null;
}

// True when the stage's JSON report exists for the selected audit.
// `stageReports` is the `stages` array from GET /api/audits/{id}/reports.
export function isStageAvailable(stageReports, stage) {
  if (!Array.isArray(stageReports)) return false;

  return stageReports.some(
    (item) => item?.stage === stage && item?.available === true
  );
}

// Decide what a page should show.
// Returns one of:
//   "loading"        data is still being fetched
//   "error"          the API could not be reached or returned an error
//   "no-audit"       there is no audit to show
//   "not-finished"   the audit is queued, running or failed without a final report
//   "stage-not-run"  the audit finished but this page's stage was skipped
//   "ready"          the final report (and the stage) are available
export function resolvePageState({
  loading,
  error,
  audit,
  stageReports,
  finalReport,
  stage,
}) {
  if (loading) return "loading";
  if (error) return "error";
  if (!audit) return "no-audit";

  if (!finalReport || !isStageAvailable(stageReports, "final")) {
    return "not-finished";
  }

  if (stage && stage !== "final" && !isStageAvailable(stageReports, stage)) {
    return "stage-not-run";
  }

  return "ready";
}

// Short label for the audit selector, e.g. "My audit · 21 Dec 2026, 10:05 · COMPLETED".
export function formatAuditLabel(audit) {
  if (!audit) return "";

  const name =
    audit.audit_name || `Audit ${String(audit.audit_id || "").slice(0, 8)}`;

  const parts = [name];

  if (audit.created_at) {
    const created = new Date(audit.created_at);

    if (!Number.isNaN(created.getTime())) {
      parts.push(
        created.toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
        })
      );
    }
  }

  const status = normalizeStatus(audit.status);

  if (status) parts.push(status);

  return parts.join(" · ");
}
