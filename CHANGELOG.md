# Changelog

All notable changes to ModelAudit are listed here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Read-only demo mode for the frontend (`VITE_DEMO_MODE=true`, or `npm run build:demo` / `npm run dev:demo`). It reads saved audits from `frontend/public/demo/` instead of the API, hides New Audit, cancel, delete and sign-in, and shows a Demo banner. Normal builds are unchanged.
- `npm run export-demo -- <audit id> ...` copies completed audits from `reports/audit_runs/` into `frontend/public/demo/` and shortens local folder paths.
- Two saved audits bundled as demo data: "Candidate Security" (all stages) and "Candidate Assessment" (activation, behavioral and trigger stages turned off).
- `frontend/vercel.json` for hosting the demo on Vercel (demo build, `dist` output, page-link rewrite).
- Optional password: set `MODELAUDIT_PASSWORD` and every `/api` route except health and sign-in needs a session token. The web app shows a sign-in screen and a sign-out button. Failed sign-ins are limited to 5 per 5 minutes per address.
- `GET /api/models` lists the folders in the models directory. The New Audit page picks the base and candidate from drop-downs instead of typed paths.
- Cancel and delete audits: `POST /api/audits/{id}/cancel` (a running audit stops between stages) and `DELETE /api/audits/{id}`, with buttons and confirmations on the New Audit page, and a new **Previous audits** list. New status `CANCELLED`.
- Structured logging to the console and `logs/modelaudit.log` (JSON lines): requests, sign-ins, and audit submitted, started, stage, completed, failed, cancelled and deleted.
- Settings through environment variables (`MODELAUDIT_*`), listed in `.env.example`.

### Changed

- Audits can only read model folders inside the models directory (`models/` or `MODELAUDIT_MODELS_DIR`). Paths that resolve outside it are rejected.
- `MODELAUDIT_ENV=production` turns off `/docs`, `/redoc` and `/openapi.json`.
- API version 1.2.0.

### Fixed

- An empty `VITE_API_BASE_URL` now means "same origin" instead of falling back to `http://127.0.0.1:8000` (`??` instead of `||`).

## [0.1.0] - 2026-12-21

First tagged version of the research prototype: a FastAPI backend, the analysis engine and a React dashboard that run a full base-versus-candidate audit locally.

### Added

- **API** (phase 2): per-audit report routes `GET /api/audits/{id}/reports`, `/reports/{stage}` and `/reports/html`, and `POST /api/audits/{id}/recover` to restore a failed audit from its saved reports. Audits left QUEUED or RUNNING when the server stopped are marked FAILED and interrupted on the next start.
- **New Audit page** (phase 3): checks the model paths through the API, starts the audit, follows its progress every 2 seconds with a stage list, survives a page reload, offers recovery after a failure and links to the HTML report.
- **Audit selector** (phase 4): every page shows the audit picked in the top bar (newest completed by default, remembered between visits, or chosen with a `?audit=<id>` link) and reads that audit's own reports.
- **Report tables** (phase 5): the HTML report lists modified tensors and prompts with different responses. Model Inspection shows the configuration and SHA-256 fingerprints from the integrity report.
- **Tests** (phase 6): pipeline, service and executor tests that run without torch, and Node tests for the page data mapping. 155 backend tests pass and 3 torch-only tests skip without torch; 43 frontend tests pass.
- **Documentation** (phase 7): new README, `docs/running-an-audit.md`, `docs/api.md` and `docs/architecture.md`.
- **CI and project files** (phase 8): GitHub Actions workflow for the Python tests and the frontend lint, tests and build; `CONTRIBUTING.md`; this changelog.

### Changed

- Severity labels use one scale everywhere: LOW, MODERATE, HIGH, CRITICAL, or UNKNOWN when there is no score (phase 1).
- Pages show "Not available" for missing report fields instead of built-in sample numbers and model names. Model names come from the base and candidate folder names (phase 5).
- Audit ids must be UUIDs (phase 2).
- Dependencies now list torch, transformers 4.56+, FastAPI, pydantic, uvicorn, PyYAML, and pytest with httpx2 for tests (phases 1 and 2).

### Fixed

- The behavioral evidence counted differences incorrectly (phase 1).
- Activation layers were shown one block off in the dashboard (phase 1).
- Explanations said evidence was available for stages that were skipped, and the HTML report always said "No trigger signals" (phase 3).
- The New Audit result card never showed the overall risk score, because it read the score from the wrong field (phase 8).

[Unreleased]: https://github.com/vardhanrote/model-audit/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/vardhanrote/model-audit/releases/tag/v0.1.0
