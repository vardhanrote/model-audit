import { useContext } from "react";

import { AuditSelectionContext } from "../context/selectionContext";
import { resolvePageState } from "../utils/auditSelection";

// The selected audit, the audit list and the selected audit's reports.
export function useAuditSelection() {
  const context = useContext(AuditSelectionContext);

  if (!context) {
    throw new Error(
      "useAuditSelection must be used inside AuditSelectionProvider."
    );
  }

  return context;
}

// What a single analysis page needs: the selected audit's final report
// and whether the page's own stage ran.
export function useAuditReport(stage) {
  const selection = useAuditSelection();

  const state = resolvePageState({
    loading: selection.loading,
    error: selection.error,
    audit: selection.audit,
    stageReports: selection.stageReports,
    finalReport: selection.finalReport,
    stage,
  });

  return {
    ...selection,
    state,
    report: state === "ready" ? selection.finalReport : null,
  };
}
