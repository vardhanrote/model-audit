import {
  AUTH_TOKEN_STORAGE_KEY,
  UNAUTHORIZED_EVENT,
  authHeaders,
  resolveApiBaseUrl,
  withToken,
} from "../utils/auth";
import {
  DEMO_READ_ONLY_MESSAGE,
  demoHtmlReportUrl,
  isDemoMode,
  resolveDemoRequest,
} from "../utils/demo";

// Read-only demo: saved audits are read from public/demo/ and the API
// is never called. Turned on by VITE_DEMO_MODE=true or `--mode demo`.
export const DEMO_MODE = isDemoMode(
  import.meta.env.VITE_DEMO_MODE,
  import.meta.env.MODE
);

// `??` (not `||`): an empty VITE_API_BASE_URL means the API is on the
// same origin as the page; only a missing value uses the local API.
const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

// --------------------------------------------------
// SESSION TOKEN (only used when the API has a password)
// --------------------------------------------------

export function getAuthToken() {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable (private mode).
  }
}

// Demo mode: answer from the static files bundled with the frontend.
async function demoRequest(endpoint, options = {}) {
  const target = resolveDemoRequest(
    endpoint,
    options.method || "GET",
    import.meta.env.BASE_URL
  );

  if (!target) {
    throw new Error(DEMO_READ_ONLY_MESSAGE);
  }

  if (target.value) {
    return target.value;
  }

  let response;

  try {
    response = await fetch(target.file, {
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new Error("Unable to load the demo data.");
  }

  // A missing file can come back as the app's index.html, so anything
  // that is not JSON counts as "not in the demo".
  const contentType = response.headers.get("content-type") || "";

  if (!response.ok || !contentType.includes("application/json")) {
    throw new Error("This report is not part of the demo.");
  }

  return response.json();
}

async function request(endpoint, options = {}) {
  if (DEMO_MODE) {
    return demoRequest(endpoint, options);
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...authHeaders(getAuthToken()),
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      "Unable to connect to ModelAudit API. Ensure the backend server is running."
    );
  }

  // Signed out (wrong, expired or missing token): drop the token and
  // let the app show the sign-in screen. Login failures are handled
  // by the sign-in form itself.
  if (response.status === 401 && endpoint !== "/api/auth/login") {
    setAuthToken("");
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }

  const contentType = response.headers.get("content-type") || "";

  let data;

  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const message =
      typeof data === "object" && data?.detail
        ? data.detail
        : `API request failed with status ${response.status}.`;

    throw new Error(message);
  }

  return data;
}

// --------------------------------------------------
// SYSTEM
// --------------------------------------------------

export async function getHealth() {
  return request("/api/health");
}

export async function getApiInfo() {
  return request("/api/info");
}

// --------------------------------------------------
// SIGN IN
// --------------------------------------------------

export async function getAuthStatus() {
  return request("/api/auth/status");
}

// Signs in and keeps the session token for later requests.
export async function login(password) {
  const response = await request("/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password }),
  });

  setAuthToken(response?.token || "");

  return response;
}

export function logout() {
  setAuthToken("");
  window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
}

// --------------------------------------------------
// MODEL FOLDERS
// --------------------------------------------------

// Folders inside the API's models directory (MODELAUDIT_MODELS_DIR).
export async function getModels() {
  return request("/api/models");
}

// --------------------------------------------------
// REPORTS
// --------------------------------------------------

export async function getReports() {
  return request("/api/reports");
}

export async function getReport(reportName) {
  return request(
    `/api/reports/${encodeURIComponent(reportName)}`
  );
}

export function getHtmlReportUrl() {
  return withToken(`${API_BASE_URL}/api/reports/html`, getAuthToken());
}

// --------------------------------------------------
// ASSESSMENT
// --------------------------------------------------

export async function getFinalAssessment() {
  const response = await getReport(
    "final_modelaudit_report.json"
  );

  return response.data;
}

// --------------------------------------------------
// CONNECTION TEST
// --------------------------------------------------

export async function testApiConnection() {
  const health = await getHealth();

  return {
    connected: health.status === "healthy",
    application: health.application,
    version: health.version,
    timestamp: health.timestamp,
  };
}

// --------------------------------------------------
// AUDIT EXECUTION
// --------------------------------------------------

export async function validateAudit(payload) {
  return request("/api/audits/validate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function createAudit(payload) {
  return request("/api/audits", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function getAudit(auditId) {
  return request(`/api/audits/${encodeURIComponent(auditId)}`);
}

export async function getAudits() {
  return request("/api/audits");
}

export async function getAuditReports(auditId) {
  return request(`/api/audits/${encodeURIComponent(auditId)}/reports`);
}

export async function getAuditStageReport(auditId, stage) {
  const response = await request(
    `/api/audits/${encodeURIComponent(auditId)}/reports/${encodeURIComponent(stage)}`
  );

  return response.data;
}

// Opened in a new tab, so the session token goes in the query string.
export function getAuditHtmlReportUrl(auditId) {
  if (DEMO_MODE) {
    return demoHtmlReportUrl(auditId, import.meta.env.BASE_URL);
  }

  return withToken(
    `${API_BASE_URL}/api/audits/${encodeURIComponent(auditId)}/reports/html`,
    getAuthToken()
  );
}

export async function recoverAudit(auditId) {
  return request(`/api/audits/${encodeURIComponent(auditId)}/recover`, {
    method: "POST",
  });
}

// A queued audit stops at once; a running audit stops after the
// stage it is in.
export async function cancelAudit(auditId) {
  return request(`/api/audits/${encodeURIComponent(auditId)}/cancel`, {
    method: "POST",
  });
}

// Deletes the audit's run folder. Refused (409) while it is running.
export async function deleteAudit(auditId) {
  return request(`/api/audits/${encodeURIComponent(auditId)}`, {
    method: "DELETE",
  });
}
