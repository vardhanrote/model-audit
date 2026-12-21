// Read-only demo mode (VITE_DEMO_MODE=true or `vite build --mode demo`).
// The app reads saved audits from static files in public/demo/ instead
// of calling the ModelAudit API. Kept free of React and import.meta so
// it can be tested with `node --test`.

export const DEMO_FOLDER = "demo";

export const DEMO_READ_ONLY_MESSAGE =
  "This is a read-only demo. Running, cancelling or deleting audits needs the full ModelAudit app.";

// True when the build flag or Vite mode asks for the demo.
export function isDemoMode(flag, mode) {
  return String(flag ?? "").trim().toLowerCase() === "true" || mode === "demo";
}

// Audit ids are UUIDs and stage names are lower-case words, so anything
// else is refused instead of being turned into a file path.
const AUDIT_ID_PATTERN = /^[A-Za-z0-9-]+$/;
const STAGE_PATTERN = /^[a-z_]+$/;

function joinDemoPath(baseUrl, path) {
  const base = String(baseUrl || "/").replace(/\/+$/, "");

  return `${base}/${DEMO_FOLDER}/${path}`;
}

// What the demo returns for an API request:
//   { file: "<url>" }   read this static JSON file
//   { value: {...} }    answer with this value (no file needed)
//   null                not available in the demo (writes, model folders, ...)
export function resolveDemoRequest(endpoint, method = "GET", baseUrl = "/") {
  if (String(method).toUpperCase() !== "GET") return null;

  const path = String(endpoint || "").split("?")[0].replace(/\/+$/, "");

  if (path === "/api/auth/status") {
    return { value: { auth_required: false, authenticated: false, demo: true } };
  }

  if (path === "/api/health") {
    return {
      value: { status: "healthy", application: "ModelAudit", demo: true },
    };
  }

  if (path === "/api/audits") {
    return { file: joinDemoPath(baseUrl, "audits.json") };
  }

  const match = path.match(/^\/api\/audits\/([^/]+)(?:\/reports(?:\/([^/]+))?)?$/);

  if (!match) return null;

  const auditId = decodeURIComponent(match[1]);
  const isReports = path.includes("/reports");
  const stage = match[2] ? decodeURIComponent(match[2]) : "";

  if (!AUDIT_ID_PATTERN.test(auditId)) return null;

  if (!isReports) {
    return { file: joinDemoPath(baseUrl, `audits/${auditId}/audit.json`) };
  }

  if (!stage) {
    return { file: joinDemoPath(baseUrl, `audits/${auditId}/reports.json`) };
  }

  // The HTML report is opened as a link (see demoHtmlReportUrl), not fetched.
  if (stage === "html" || !STAGE_PATTERN.test(stage)) return null;

  return {
    file: joinDemoPath(baseUrl, `audits/${auditId}/reports/${stage}.json`),
  };
}

// Address of a saved audit's HTML report inside the demo files.
export function demoHtmlReportUrl(auditId, baseUrl = "/") {
  return joinDemoPath(baseUrl, `audits/${encodeURIComponent(auditId)}/report.html`);
}
