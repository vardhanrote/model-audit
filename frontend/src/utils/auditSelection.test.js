import test from "node:test";
import assert from "node:assert/strict";

import {
  pickAudit,
  isStageAvailable,
  resolvePageState,
  formatAuditLabel,
} from "./auditSelection.js";

const audits = [
  { audit_id: "a-old", status: "COMPLETED", created_at: "2026-12-01T10:00:00Z" },
  { audit_id: "a-run", status: "RUNNING", created_at: "2026-12-21T10:00:00Z" },
  { audit_id: "a-new", status: "COMPLETED", created_at: "2026-12-20T10:00:00Z" },
  { audit_id: "a-fail", status: "FAILED", created_at: "2026-12-19T10:00:00Z" },
];

test("pickAudit prefers the requested audit when it exists", () => {
  assert.equal(pickAudit(audits, "a-fail").audit_id, "a-fail");
});

test("pickAudit falls back to the newest completed audit", () => {
  assert.equal(pickAudit(audits, "missing").audit_id, "a-new");
  assert.equal(pickAudit(audits, null).audit_id, "a-new");
});

test("pickAudit returns null when nothing has completed", () => {
  assert.equal(pickAudit([{ audit_id: "x", status: "RUNNING" }]), null);
  assert.equal(pickAudit(undefined), null);
});

const stages = [
  { stage: "integrity", available: true },
  { stage: "activation", available: false },
  { stage: "final", available: true },
];

test("isStageAvailable reads the stage list", () => {
  assert.equal(isStageAvailable(stages, "integrity"), true);
  assert.equal(isStageAvailable(stages, "activation"), false);
  assert.equal(isStageAvailable(stages, "unknown"), false);
  assert.equal(isStageAvailable(null, "integrity"), false);
});

test("resolvePageState covers each state", () => {
  const audit = audits[0];
  const finalReport = { overall_assessment: {} };

  assert.equal(resolvePageState({ loading: true }), "loading");
  assert.equal(resolvePageState({ error: "down" }), "error");
  assert.equal(resolvePageState({ audit: null }), "no-audit");
  assert.equal(
    resolvePageState({ audit, stageReports: stages, finalReport: null }),
    "not-finished"
  );
  assert.equal(
    resolvePageState({ audit, stageReports: stages, finalReport, stage: "activation" }),
    "stage-not-run"
  );
  assert.equal(
    resolvePageState({ audit, stageReports: stages, finalReport, stage: "integrity" }),
    "ready"
  );
  assert.equal(
    resolvePageState({ audit, stageReports: stages, finalReport, stage: "final" }),
    "ready"
  );
});

test("formatAuditLabel uses the name, or a short id, and the status", () => {
  assert.match(
    formatAuditLabel({ audit_name: "Demo", status: "completed" }),
    /^Demo · COMPLETED$/
  );
  assert.match(
    formatAuditLabel({ audit_id: "1234567890abcdef", status: "RUNNING" }),
    /^Audit 12345678 · RUNNING$/
  );
  assert.equal(formatAuditLabel(null), "");
});
