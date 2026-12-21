import { RefreshCw } from "lucide-react";

import { useAuditSelection } from "../../hooks/useAuditSelection";
import { formatAuditLabel } from "../../utils/auditSelection";

// Drop-down in the top bar that chooses which audit the pages show.
export default function AuditSelector() {
  const { audits, auditId, selectAudit, reload, loading } =
    useAuditSelection();

  return (
    <div className="audit-selector">
      <label htmlFor="audit-selector-input">AUDIT</label>

      <select
        id="audit-selector-input"
        value={auditId}
        onChange={(event) => selectAudit(event.target.value)}
        disabled={audits.length === 0}
      >
        {audits.length === 0 && <option value="">No audits yet</option>}

        {audits.length > 0 && !auditId && (
          <option value="">No completed audit</option>
        )}

        {audits.map((audit) => (
          <option key={audit.audit_id} value={audit.audit_id}>
            {formatAuditLabel(audit)}
          </option>
        ))}
      </select>

      <button
        type="button"
        className="audit-selector-refresh"
        onClick={reload}
        title="Refresh audits"
        aria-label="Refresh audits"
        disabled={loading}
      >
        <RefreshCw size={14} />
      </button>
    </div>
  );
}
