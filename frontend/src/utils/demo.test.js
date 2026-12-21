import test from "node:test";
import assert from "node:assert/strict";

import {
  DEMO_READ_ONLY_MESSAGE,
  demoHtmlReportUrl,
  isDemoMode,
  resolveDemoRequest,
} from "./demo.js";

const ID = "86a4ca5d-4051-4108-a559-6490322df29c";

test("isDemoMode is on only for 'true' or the demo mode", () => {
  assert.equal(isDemoMode("true"), true);
  assert.equal(isDemoMode(" TRUE "), true);
  assert.equal(isDemoMode(undefined, "demo"), true);
  assert.equal(isDemoMode(undefined, "production"), false);
  assert.equal(isDemoMode("false", "development"), false);
  assert.equal(isDemoMode("1"), false);
  assert.equal(isDemoMode(""), false);
});

test("the audit list and one audit map to static files", () => {
  assert.deepEqual(resolveDemoRequest("/api/audits"), {
    file: "/demo/audits.json",
  });
  assert.deepEqual(resolveDemoRequest(`/api/audits/${ID}`), {
    file: `/demo/audits/${ID}/audit.json`,
  });
});

test("report listings and stage reports map to static files", () => {
  assert.deepEqual(resolveDemoRequest(`/api/audits/${ID}/reports`), {
    file: `/demo/audits/${ID}/reports.json`,
  });
  assert.deepEqual(resolveDemoRequest(`/api/audits/${ID}/reports/final`), {
    file: `/demo/audits/${ID}/reports/final.json`,
  });
  assert.deepEqual(
    resolveDemoRequest(`/api/audits/${ID}/reports/risk_assessment`),
    { file: `/demo/audits/${ID}/reports/risk_assessment.json` }
  );
});

test("a sub-path base URL is kept in front of the demo folder", () => {
  assert.deepEqual(resolveDemoRequest("/api/audits", "GET", "/model-audit/"), {
    file: "/model-audit/demo/audits.json",
  });
  assert.equal(
    demoHtmlReportUrl(ID, "/model-audit/"),
    `/model-audit/demo/audits/${ID}/report.html`
  );
  assert.equal(demoHtmlReportUrl(ID), `/demo/audits/${ID}/report.html`);
});

test("sign-in is never required in the demo", () => {
  const result = resolveDemoRequest("/api/auth/status");

  assert.equal(result.value.auth_required, false);
  assert.equal(resolveDemoRequest("/api/health").value.status, "healthy");
});

test("writes and server-only endpoints are not available", () => {
  assert.equal(resolveDemoRequest("/api/audits", "POST"), null);
  assert.equal(resolveDemoRequest("/api/audits/validate", "POST"), null);
  assert.equal(resolveDemoRequest(`/api/audits/${ID}/cancel`, "POST"), null);
  assert.equal(resolveDemoRequest(`/api/audits/${ID}`, "DELETE"), null);
  assert.equal(resolveDemoRequest(`/api/audits/${ID}/recover`, "POST"), null);
  assert.equal(resolveDemoRequest("/api/auth/login", "POST"), null);
  assert.equal(resolveDemoRequest("/api/models"), null);
  assert.equal(resolveDemoRequest(`/api/audits/${ID}/results`), null);
  assert.equal(resolveDemoRequest(`/api/audits/${ID}/reports/html`), null);
  assert.match(DEMO_READ_ONLY_MESSAGE, /read-only demo/);
});

test("odd ids and stage names are refused, not turned into paths", () => {
  assert.equal(resolveDemoRequest("/api/audits/..%2F..%2Fsecret"), null);
  assert.equal(resolveDemoRequest(`/api/audits/${ID}/reports/..%2Fx`), null);
  assert.equal(resolveDemoRequest(`/api/audits/${ID}/reports/Final.json`), null);
});
