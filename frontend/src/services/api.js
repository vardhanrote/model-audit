const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

async function request(endpoint, options = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      "Unable to connect to ModelAudit API. Ensure the backend server is running."
    );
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
  return `${API_BASE_URL}/api/reports/html`;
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

export function getAuditHtmlReportUrl(auditId) {
  return `${API_BASE_URL}/api/audits/${encodeURIComponent(auditId)}/reports/html`;
}

export async function recoverAudit(auditId) {
  return request(`/api/audits/${encodeURIComponent(auditId)}/recover`, {
    method: "POST",
  });
}
