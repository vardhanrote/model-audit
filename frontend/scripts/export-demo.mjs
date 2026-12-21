// Copies saved audits into public/demo/ for the read-only demo build.
//
//   npm run export-demo -- <audit id> [<audit id> ...]
//
// Reads ../reports/audit_runs/<id>/ (change with --runs <folder>) and
// writes public/demo/ (change with --out <folder>). The output folder
// is replaced each time. Local folder paths such as C:\Users\... are
// shortened to models/<name> or reports/<...> so no machine paths are
// published.

import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Same names as STAGE_REPORTS in api/services/audit_service.py.
export const STAGE_REPORTS = {
  integrity: "base_self_check.json",
  static: "static_analysis.json",
  activation: "activation_analysis.json",
  behavioral: "behavioral_analysis.json",
  triggers: "trigger_analysis.json",
  risk_assessment: "unified_risk_assessment.json",
  explainability: "explainability_report.json",
  final: "final_modelaudit_report.json",
};

export const HTML_REPORT_FILENAME = "final_modelaudit_report.html";
const METADATA_FILENAME = "audit_metadata.json";

// Windows paths (C:\...\file, also JSON-escaped as C:\\...) and Unix
// home-style paths (/home/..., /Users/..., /root/..., /mnt/...).
const WINDOWS_PATH = /[A-Za-z]:(?:\\{1,2}[^\\\s"'<>|]+)+\\{0,2}/g;
const UNIX_PATH = /(?<![\w.])\/(?:home|Users|root|mnt|tmp|var|opt)(?:\/[^/\s"'<>|]+)+\/?/g;

// Keeps the part of a path from its models/ or reports/ folder on
// (models\base -> models/base), or just the last name otherwise.
export function shortenPath(localPath) {
  const parts = localPath.split(/[\\/]+/).filter(Boolean);
  const lower = parts.map((part) => part.toLowerCase());

  for (let index = lower.length - 1; index >= 0; index -= 1) {
    if (lower[index] === "models" || lower[index] === "reports") {
      return parts.slice(index).join("/");
    }
  }

  return parts[parts.length - 1] || "";
}

export function scrubText(text) {
  return String(text)
    .replace(WINDOWS_PATH, (match) => shortenPath(match))
    .replace(UNIX_PATH, (match) => shortenPath(match));
}

// Scrubs every string (keys included) in a parsed JSON value.
export function scrubValue(value) {
  if (typeof value === "string") return scrubText(value);

  if (Array.isArray(value)) return value.map(scrubValue);

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [scrubText(key), scrubValue(item)])
    );
  }

  return value;
}

// Same shape as GET /api/audits/{id}/reports.
export function buildReportListing(metadata, availableFiles) {
  return {
    audit_id: metadata.audit_id,
    status: metadata.status,
    stages: Object.entries(STAGE_REPORTS).map(([stage, filename]) => ({
      stage,
      filename,
      available: availableFiles.has(filename),
    })),
    html_available: availableFiles.has(HTML_REPORT_FILENAME),
  };
}

// Same shape as GET /api/audits/{id}/reports/{stage}.
export function wrapStageReport(auditId, stage, data) {
  return { status: "success", audit_id: auditId, stage, data };
}

// Same order as GET /api/audits: newest first.
export function sortAudits(audits) {
  return [...audits].sort((a, b) =>
    String(b.created_at || "").localeCompare(String(a.created_at || ""))
  );
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf-8"));
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf-8");
}

export async function exportDemo({ auditIds, runsDir, outDir }) {
  if (!auditIds.length) {
    throw new Error("Give at least one audit id to export.");
  }

  const audits = [];

  await rm(outDir, { recursive: true, force: true });

  for (const auditId of auditIds) {
    if (!/^[A-Za-z0-9-]+$/.test(auditId)) {
      throw new Error(`'${auditId}' is not an audit id.`);
    }

    const runDir = path.join(runsDir, auditId);
    const metadataFile = path.join(runDir, METADATA_FILENAME);

    if (!existsSync(metadataFile)) {
      throw new Error(`No saved audit at ${runDir}.`);
    }

    const metadata = scrubValue(await readJson(metadataFile));

    if (metadata.status !== "COMPLETED") {
      throw new Error(
        `Audit ${auditId} is ${metadata.status}; only completed audits can be exported.`
      );
    }

    const auditOut = path.join(outDir, "audits", auditId);
    const available = new Set();

    for (const [stage, filename] of Object.entries(STAGE_REPORTS)) {
      const file = path.join(runDir, filename);

      if (!existsSync(file)) continue;

      available.add(filename);

      await writeJson(
        path.join(auditOut, "reports", `${stage}.json`),
        wrapStageReport(auditId, stage, scrubValue(await readJson(file)))
      );
    }

    const htmlFile = path.join(runDir, HTML_REPORT_FILENAME);

    if (existsSync(htmlFile)) {
      available.add(HTML_REPORT_FILENAME);
      await writeFile(
        path.join(auditOut, "report.html"),
        scrubText(await readFile(htmlFile, "utf-8")),
        "utf-8"
      );
    }

    await writeJson(path.join(auditOut, "audit.json"), metadata);
    await writeJson(
      path.join(auditOut, "reports.json"),
      buildReportListing(metadata, available)
    );

    audits.push(metadata);
  }

  const sorted = sortAudits(audits);

  await writeJson(path.join(outDir, "audits.json"), {
    audits: sorted,
    count: sorted.length,
  });

  return sorted;
}

function parseArgs(argv, frontendDir) {
  const options = {
    auditIds: [],
    runsDir: path.resolve(frontendDir, "..", "reports", "audit_runs"),
    outDir: path.resolve(frontendDir, "public", "demo"),
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--runs") options.runsDir = path.resolve(argv[++index]);
    else if (arg === "--out") options.outDir = path.resolve(argv[++index]);
    else options.auditIds.push(arg);
  }

  return options;
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const options = parseArgs(process.argv.slice(2), frontendDir);

  exportDemo(options)
    .then((audits) => {
      for (const audit of audits) {
        console.log(`Exported ${audit.audit_id} (${audit.audit_name || "unnamed"})`);
      }
      console.log(`Demo files written to ${options.outDir}`);
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
