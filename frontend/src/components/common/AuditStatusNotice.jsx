import { Link } from "react-router-dom";

import { useAuditSelection } from "../../hooks/useAuditSelection";
import { DEMO_MODE } from "../../services/api";
import { formatAuditLabel } from "../../utils/auditSelection";

const STAGE_LABELS = {
  integrity: "integrity check",
  static: "static analysis",
  activation: "activation analysis",
  behavioral: "behavioral analysis",
  triggers: "trigger analysis",
  final: "final report",
};

function describe(state, audit, stage, error) {
  const stageLabel = STAGE_LABELS[stage] || "this stage";

  switch (state) {
    case "loading":
      return {
        title: "Loading audit data…",
        body: "Fetching the selected audit's reports from the ModelAudit API.",
      };
    case "error":
      return {
        title: "Unable to load audit data",
        body: error || "The ModelAudit API did not respond.",
        retry: true,
      };
    case "no-audit":
      return {
        title: "No completed audit yet",
        body: "Run an audit to see its results here. Nothing on this page is shown until a real audit has finished.",
        newAudit: true,
      };
    case "not-finished": {
      const status = String(audit?.status || "").toUpperCase();

      if (status === "CANCELLED") {
        return {
          title: "This audit was cancelled before its final report was written",
          body: "Choose another audit above, or start a new one from New Audit.",
          newAudit: true,
        };
      }

      return {
        title:
          status === "FAILED"
            ? "This audit failed before its final report was written"
            : "This audit has not finished yet",
        body:
          status === "FAILED"
            ? "Open New Audit to see the error or recover it, or choose another audit above."
            : "Results appear here once the audit completes. Use refresh in the top bar to check again.",
        retry: status !== "FAILED",
        newAudit: status === "FAILED",
      };
    }
    case "stage-not-run":
      return {
        title: `The ${stageLabel} did not run for this audit`,
        body: `This audit has no ${stageLabel} report, usually because the module was turned off. Choose another audit above or start a new one with it enabled.`,
        newAudit: true,
      };
    default:
      return null;
  }
}

// Shown in place of a page's content when there is no data to display.
export default function AuditStatusNotice({ state, stage }) {
  const { audit, error, reload } = useAuditSelection();
  const described = describe(state, audit, stage, error);

  if (!described) return null;

  // The read-only demo has no New Audit page to send people to.
  const content = DEMO_MODE
    ? {
        ...described,
        body:
          state === "stage-not-run"
            ? `This audit has no ${STAGE_LABELS[stage] || "stage"} report because the module was turned off. Choose the other demo audit in the top bar to see it.`
            : described.body,
        newAudit: false,
      }
    : described;

  return (
    <section
      className={`audit-status-notice audit-status-notice--${state}`}
      role={state === "error" ? "alert" : "status"}
    >
      {audit && <span className="audit-status-notice-audit">{formatAuditLabel(audit)}</span>}

      <h2>{content.title}</h2>
      <p>{content.body}</p>

      {(content.retry || content.newAudit) && (
        <div className="audit-status-notice-actions">
          {content.retry && (
            <button type="button" onClick={reload}>
              Try again
            </button>
          )}

          {content.newAudit && <Link to="/new-audit">Go to New Audit</Link>}
        </div>
      )}
    </section>
  );
}
