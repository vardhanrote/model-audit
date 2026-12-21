import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  buildReportListing,
  exportDemo,
  scrubText,
  scrubValue,
  shortenPath,
  sortAudits,
  wrapStageReport,
} from "./export-demo.mjs";

const WIN_BASE = "C:\\Users\\Someone\\Downloads\\starter\\modelaudit\\models\\base";

test("shortenPath keeps the models/ or reports/ part", () => {
  assert.equal(shortenPath(WIN_BASE), "models/base");
  assert.equal(
    shortenPath("C:\\Users\\x\\modelaudit\\reports\\audit_runs\\abc\\final.json"),
    "reports/audit_runs/abc/final.json"
  );
  assert.equal(shortenPath("/home/x/project/models/candidate"), "models/candidate");
  assert.equal(shortenPath("D:\\work\\weights"), "weights");
});

test("scrubText removes machine paths inside longer text", () => {
  assert.equal(scrubText(`Loaded ${WIN_BASE} ok`), "Loaded models/base ok");
  assert.equal(
    scrubText("Path: /Users/someone/code/models/base."),
    "Path: models/base."
  );
  // JSON-escaped backslashes, as found in HTML <pre> blocks.
  assert.equal(scrubText("C:\\\\Users\\\\a\\\\models\\\\base"), "models/base");
});

test("scrubText leaves normal report text alone", () => {
  const text = "Ratio: 1/2 and/or 3:4. Formula:\n\\[ x \\]";

  assert.equal(scrubText(text), text);
  assert.equal(scrubText("layer 3 changed"), "layer 3 changed");
});

test("scrubValue walks nested objects and arrays", () => {
  const value = scrubValue({
    base_path: WIN_BASE,
    nested: [{ source: WIN_BASE }, 3, null, true],
  });

  assert.deepEqual(value, {
    base_path: "models/base",
    nested: [{ source: "models/base" }, 3, null, true],
  });
});

test("listing, wrapping and sorting match the API's shapes", () => {
  const listing = buildReportListing(
    { audit_id: "a", status: "COMPLETED" },
    new Set(["final_modelaudit_report.json", "final_modelaudit_report.html"])
  );

  assert.equal(listing.html_available, true);
  assert.equal(listing.stages.find((s) => s.stage === "final").available, true);
  assert.equal(listing.stages.find((s) => s.stage === "static").available, false);

  assert.deepEqual(wrapStageReport("a", "final", { x: 1 }), {
    status: "success",
    audit_id: "a",
    stage: "final",
    data: { x: 1 },
  });

  assert.deepEqual(
    sortAudits([{ created_at: "2026-01-01" }, { created_at: "2026-02-01" }]).map(
      (a) => a.created_at
    ),
    ["2026-02-01", "2026-01-01"]
  );
});

async function makeRun(runsDir, id, metadata, files = {}) {
  const dir = path.join(runsDir, id);

  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, "audit_metadata.json"),
    JSON.stringify({ audit_id: id, ...metadata })
  );

  for (const [name, content] of Object.entries(files)) {
    await writeFile(path.join(dir, name), content);
  }
}

test("exportDemo writes scrubbed files in the API's layout", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "demo-export-"));
  const runsDir = path.join(root, "runs");
  const outDir = path.join(root, "out");

  await makeRun(
    runsDir,
    "aaaa-1",
    { status: "COMPLETED", created_at: "2026-01-01", base_path: WIN_BASE },
    {
      "final_modelaudit_report.json": JSON.stringify({ base_model: WIN_BASE }),
      "final_modelaudit_report.html": `<p>${WIN_BASE}</p>`,
    }
  );
  await makeRun(runsDir, "bbbb-2", { status: "COMPLETED", created_at: "2026-03-01" });

  await exportDemo({ auditIds: ["aaaa-1", "bbbb-2"], runsDir, outDir });

  const list = JSON.parse(await readFile(path.join(outDir, "audits.json"), "utf-8"));
  assert.deepEqual(list.audits.map((a) => a.audit_id), ["bbbb-2", "aaaa-1"]);
  assert.equal(list.audits[1].base_path, "models/base");

  const final = JSON.parse(
    await readFile(path.join(outDir, "audits/aaaa-1/reports/final.json"), "utf-8")
  );
  assert.equal(final.data.base_model, "models/base");

  const html = await readFile(path.join(outDir, "audits/aaaa-1/report.html"), "utf-8");
  assert.equal(html, "<p>models/base</p>");

  const listing = JSON.parse(
    await readFile(path.join(outDir, "audits/bbbb-2/reports.json"), "utf-8")
  );
  assert.equal(listing.html_available, false);
  assert.equal(existsSync(path.join(outDir, "audits/bbbb-2/report.html")), false);
});

test("exportDemo refuses unfinished audits and bad ids", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "demo-export-"));
  const runsDir = path.join(root, "runs");
  const outDir = path.join(root, "out");

  await makeRun(runsDir, "cccc-3", { status: "FAILED" });

  await assert.rejects(
    exportDemo({ auditIds: ["cccc-3"], runsDir, outDir }),
    /only completed audits/
  );
  await assert.rejects(
    exportDemo({ auditIds: ["../x"], runsDir, outDir }),
    /not an audit id/
  );
  await assert.rejects(exportDemo({ auditIds: [], runsDir, outDir }), /at least one/);
});
