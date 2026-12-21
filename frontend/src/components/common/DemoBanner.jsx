import { Eye } from "lucide-react";

import { DEMO_MODE } from "../../services/api";

// Strip shown above every page in the read-only demo build.
export default function DemoBanner() {
  if (!DEMO_MODE) return null;

  return (
    <div className="demo-banner" role="note">
      <Eye size={15} strokeWidth={1.8} aria-hidden="true" />
      <strong>Demo</strong>
      <span>
        Read-only view of two saved audits. Running new audits needs the
        full ModelAudit app on your own machine.
      </span>
    </div>
  );
}
