import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  getAudits,
  getAuditReports,
  getAuditStageReport,
} from "../services/api";
import {
  AUDIT_QUERY_PARAM,
  SELECTED_AUDIT_STORAGE_KEY,
  isStageAvailable,
  pickAudit,
} from "../utils/auditSelection";
import { AuditSelectionContext } from "./selectionContext";

function readStoredAuditId() {
  try {
    return window.localStorage.getItem(SELECTED_AUDIT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function storeAuditId(auditId) {
  try {
    if (auditId) {
      window.localStorage.setItem(SELECTED_AUDIT_STORAGE_KEY, auditId);
    } else {
      window.localStorage.removeItem(SELECTED_AUDIT_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable (private mode); selection still works in memory.
  }
}

const EMPTY_REPORTS = {
  key: "",
  stages: [],
  finalReport: null,
  integrityReport: null,
  htmlAvailable: false,
  error: null,
};

// Loads the list of audits, keeps track of the selected one, and loads
// the selected audit's stage list, final report and integrity report
// (base_self_check.json: model config and checkpoint hashes) for every page.
export function AuditSelectionProvider({ children }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedAuditId = searchParams.get(AUDIT_QUERY_PARAM) || "";

  const [preferredId, setPreferredId] = useState(
    () => linkedAuditId || readStoredAuditId()
  );

  const [reloadToken, setReloadToken] = useState(0);

  // A link such as /?audit=<id> selects that audit. Adjusting state during
  // render (instead of in an effect) is the React-recommended pattern here.
  const [lastLinkedId, setLastLinkedId] = useState(linkedAuditId);

  if (linkedAuditId !== lastLinkedId) {
    setLastLinkedId(linkedAuditId);

    if (linkedAuditId) {
      setPreferredId(linkedAuditId);
      // The linked audit may be newer than the loaded list, so reload it.
      setReloadToken((value) => value + 1);
    }
  }

  useEffect(() => {
    storeAuditId(preferredId);
  }, [preferredId]);

  const [auditList, setAuditList] = useState({
    token: -1,
    audits: [],
    error: null,
  });

  // Load the audit list.
  useEffect(() => {
    let cancelled = false;

    getAudits()
      .then((response) => {
        if (!cancelled) {
          setAuditList({
            token: reloadToken,
            audits: response?.audits || [],
            error: null,
          });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setAuditList({ token: reloadToken, audits: [], error: error.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const audits = auditList.audits;
  const auditsLoading = auditList.token !== reloadToken;

  const audit = useMemo(
    () => pickAudit(audits, preferredId),
    [audits, preferredId]
  );

  const auditId = audit?.audit_id || "";
  const reportsKey = auditId ? `${auditId}:${reloadToken}` : "";

  const [reports, setReports] = useState(EMPTY_REPORTS);

  // Load the selected audit's stage list and final report.
  useEffect(() => {
    if (!auditId) return undefined;

    let cancelled = false;
    const key = `${auditId}:${reloadToken}`;

    async function loadReports() {
      try {
        const listing = await getAuditReports(auditId);
        const stages = listing?.stages || [];

        const [finalReport, integrityReport] = await Promise.all([
          isStageAvailable(stages, "final")
            ? getAuditStageReport(auditId, "final")
            : null,
          // Model identity only; a missing file must not break the pages.
          isStageAvailable(stages, "integrity")
            ? getAuditStageReport(auditId, "integrity").catch(() => null)
            : null,
        ]);

        if (!cancelled) {
          setReports({
            key,
            stages,
            finalReport,
            integrityReport,
            htmlAvailable: listing?.html_available === true,
            error: null,
          });
        }
      } catch (error) {
        if (!cancelled) {
          setReports({ ...EMPTY_REPORTS, key, error: error.message });
        }
      }
    }

    loadReports();

    return () => {
      cancelled = true;
    };
  }, [auditId, reloadToken]);

  // Only use reports that belong to the current selection.
  const current =
    reportsKey && reports.key === reportsKey ? reports : EMPTY_REPORTS;
  const reportsLoading = Boolean(reportsKey) && reports.key !== reportsKey;

  const selectAudit = useCallback(
    (nextId) => {
      setPreferredId(nextId);

      // Drop a stale ?audit= link so it does not override the new choice.
      if (searchParams.has(AUDIT_QUERY_PARAM)) {
        const next = new URLSearchParams(searchParams);
        next.delete(AUDIT_QUERY_PARAM);
        setSearchParams(next, { replace: true });
      }
    },
    [searchParams, setSearchParams]
  );

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  const value = useMemo(
    () => ({
      audits,
      audit,
      auditId,
      selectAudit,
      reload,
      stageReports: current.stages,
      finalReport: current.finalReport,
      integrityReport: current.integrityReport,
      htmlAvailable: current.htmlAvailable,
      loading: auditsLoading || reportsLoading,
      error: auditList.error || current.error,
    }),
    [
      audits,
      audit,
      auditId,
      selectAudit,
      reload,
      current,
      auditsLoading,
      reportsLoading,
      auditList.error,
    ]
  );

  return (
    <AuditSelectionContext.Provider value={value}>
      {children}
    </AuditSelectionContext.Provider>
  );
}
