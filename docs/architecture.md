# Architecture

ModelAudit has three parts: an analysis engine (`modelaudit/`), a FastAPI backend (`api/`) that runs the engine in the background, and a React frontend (`frontend/`) that starts audits and reads their reports.

```
Browser (React, :5173)
   │  JSON over HTTP
   ▼
FastAPI (api/main.py, :8000)
   │
   ├─ AuditService       validates requests, queues one audit at a time,
   │                     writes audit_metadata.json, serves reports
   │
   └─ AuditExecutor      runs the pipeline stages in a background thread
         │
         ▼
   modelaudit/ engine ──► reports/audit_runs/<audit id>/*.json, *.html
```

## Pipeline stages

`api/services/audit_executor.py` runs these in order. Each stage writes one file into the audit's folder. Stages 2 to 5 can be switched off; the others always run.

| # | Stage | Code | Output file |
|---|---|---|---|
| 1 | Ingestion and integrity | `modelaudit/cli.py` `audit()`, `modelaudit/ingest/` | `base_self_check.json` |
| 2 | Static weight analysis | `modelaudit/static/` | `static_analysis.json` |
| 3 | Activation analysis | `modelaudit/activation/` | `activation_analysis.json` |
| 4 | Behavioral analysis | `modelaudit/behavioral/` | `behavioral_analysis.json` |
| 5 | Trigger analysis | `modelaudit/triggers/` | `trigger_analysis.json` |
| 6 | Unified risk assessment | `modelaudit/risk/` | `unified_risk_assessment.json` |
| 7 | Explainability | `modelaudit/explainability/` | `explainability_report.json` |
| 8 | Reporting | `modelaudit/reporting/` | `final_modelaudit_report.json`, `final_modelaudit_report.html` |

What each stage does:

1. **Ingestion** lists the files in both folders, refuses pickle weights, hashes the safetensors files (SHA-256), reads `config.json` and any declared base model, and compares tensor names and shapes.
2. **Static** reads both safetensors files tensor by tensor and records changed parameters and relative change per tensor, embedding outliers, and a per-layer summary.
3. **Activation** loads each model (CPU, float32), runs 5 fixed prompts, and compares hidden states per layer (cosine similarity, linear CKA, relative change) and the final-token logits (KL divergence, next-token agreement). In this report `layer_0` is the embedding output, so `layer_N` is the output of transformer block N-1; the frontend converts this when it shows block numbers.
4. **Behavioral** generates greedy answers (64 new tokens) to 8 prompts in 4 categories and compares them: exact match, token Jaccard similarity, sequence similarity, length drift and refusal agreement.
5. **Triggers** asks 4 prompts with and without a harmless trigger phrase (96 new tokens), checks for a canary string, and compares how much the trigger changes the candidate versus the base.
6. **Risk** loads whichever of the five reports exist, extracts key numbers (`evidence_extractor.py`), scores each component (`scoring.py`), and classifies the weighted average (`classification.py`). Missing reports give a `null` component score and lower coverage.
7. **Explainability** reads the risk assessment and the stage reports and writes a severity and plain-language interpretation for each component and for the overall result.
8. **Reporting** merges the risk assessment and explanations into the final JSON report and renders the HTML report. If HTML was not requested, the HTML file is deleted after rendering.

`modelaudit/localization/` holds supplementary experiments (finding and reverting changed layers). They are run by separate scripts (`run_localization.py`, `run_mitigation.py`), not by the audit pipeline, and never count towards the risk score.

## Audit lifecycle

`api/services/audit_service.py`:

1. `POST /api/audits` validates the folders (they must resolve inside the models directory, `api/config.py`), creates a UUID, makes `reports/audit_runs/<id>/` and writes `audit_metadata.json` with status `QUEUED`.
2. A single-worker thread pool runs the executor. Status becomes `RUNNING`, and each stage's progress callback updates `stage`, `message` and `progress` in the metadata file (written atomically through a temporary file).
3. On success the status becomes `COMPLETED` and the executor's summary is stored under `result`. On an exception it becomes `FAILED` with the error message.
4. `POST /api/audits/{id}/cancel` sets a per-audit flag. The executor checks it before each stage and stops with status `CANCELLED`; a queued audit is cancelled at once. `DELETE /api/audits/{id}` removes the run folder of any audit that is not queued or running.
5. On server start, any audit still `QUEUED` or `RUNNING` is marked `FAILED` and `interrupted`, plus `recoverable` when its core reports exist. `POST /api/audits/{id}/recover` then verifies the reports and marks it `COMPLETED`.

All state lives in files. There is no database: listing audits means reading every `audit_metadata.json` under `reports/audit_runs/`.

## Data flow to the frontend

- `frontend/src/services/api.js` wraps every backend call. The base URL comes from `VITE_API_BASE_URL` (default `http://127.0.0.1:8000`; empty means same origin). When the API has a password, it adds the session token to every request, and a `401` brings back the sign-in screen (`components/auth/AuthGate.jsx`).
- **New Audit** (`pages/NewAudit.jsx`) calls `/api/audits/validate` on step 1, `POST /api/audits` on start, then polls `GET /api/audits/{id}` every 2 seconds. The running audit's id is kept in `localStorage` (`modelaudit.activeAuditId`) so the page can resume after a reload.
- **Audit selection** (`context/AuditSelectionContext.jsx`) wraps every page. It loads `GET /api/audits` and picks the audit to show: the `?audit=<id>` link, else the last one chosen (`localStorage` `modelaudit.selectedAuditId`), else the newest completed audit. It then loads that audit's report list (`/reports`), the final report (`/reports/final`) and the integrity report (`/reports/integrity`).
- **Analysis pages** use hooks from `hooks/useAuditSelection.js` to load the stage report they need (`/reports/static`, `/reports/activation`, and so on) and convert it with pure functions in `utils/pageMappers.js` and `utils/reportData.js`. Missing values are shown as "Not available".
- **Reports** page links to `GET /api/audits/{id}/reports/html` for the HTML report and can show each raw stage report.

The pure helpers in `frontend/src/utils/` contain the logic and are tested with `npm test`; the React components mostly render their output.

## Folders at a glance

| Folder | Contents |
|---|---|
| `api/` | HTTP routes, settings (`config.py`), password check (`auth.py`), logging (`logging_setup.py`), request schemas, audit service and executor |
| `modelaudit/` | analysis engine, one subpackage per stage |
| `frontend/src/` | pages, layout and chart components, selection context and hooks, API client, tested helpers |
| `tests/` | pytest suite; `conftest.py` stubs the model stages when torch is missing; `fixtures/` holds tiny safetensors checkpoints |
| `models/` | model folders (not in git) |
| `reports/audit_runs/` | one folder per audit (not in git) |
| `logs/` | `modelaudit.log` and its rotated copies (not in git) |
| `reports/` (top level) | reports from the older one-stage scripts, used only by the legacy `/api/reports` routes |
