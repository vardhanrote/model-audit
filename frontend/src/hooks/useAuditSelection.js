import { useContext, useEffect, useMemo, useState } from "react";

import { AuditSelectionContext } from "../context/selectionContext";
import { getAuditStageReport } from "../services/api";
import { isStageAvailable, resolvePageState } from "../utils/auditSelection";
import { buildModelInfo } from "../utils/reportData";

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


// Model names, architecture, layer count, precision and checkpoint hashes
// for the selected audit. Missing values are null (shown as "Not available").
export function useModelInfo() {
  const { audit, integrityReport, finalReport } = useAuditSelection();

  return useMemo(
    () => buildModelInfo({ audit, integrityReport, finalReport }),
    [audit, integrityReport, finalReport]
  );
}


// One stage's full JSON report for the selected audit (for details the
// final report leaves out, such as the trigger strings). `data` is null
// while loading, when the stage did not run, or when loading failed.
export function useStageReport(stage) {
  const { auditId, stageReports } = useAuditSelection();

  const available = Boolean(auditId) && isStageAvailable(stageReports, stage);
  const key = available ? `${auditId}:${stage}` : "";

  const [result, setResult] = useState({ key: "", data: null, error: null });

  useEffect(() => {
    if (!key) return undefined;

    let cancelled = false;

    getAuditStageReport(auditId, stage)
      .then((data) => {
        if (!cancelled) setResult({ key, data, error: null });
      })
      .catch((error) => {
        if (!cancelled) setResult({ key, data: null, error: error.message });
      });

    return () => {
      cancelled = true;
    };
  }, [key, auditId, stage]);

  const current = key && result.key === key ? result : null;

  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: Boolean(key) && !current,
    available,
  };
}
