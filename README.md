# ModelAudit

**Live demo:** [model-audit-phi.vercel.app](https://model-audit-phi.vercel.app) (read-only: browse two saved audits, no install needed)

ModelAudit is a local research tool that compares an open-weight **base** language model with a fine-tuned **candidate** derived from it. It looks for evidence that the candidate was changed in ways worth reviewing: modified weights, shifted internal activations, different answers, and responses to hidden trigger phrases. The evidence is combined into a heuristic 0 to 100 risk score, an explanation of each component, and a JSON and HTML report.

ModelAudit is a research prototype. A low score does not prove a model is safe.

## Features

- **Checkpoint integrity**: scans both model folders, refuses pickle weight files (`.bin`, `.pt`, `.pth`, `.ckpt`, `.pkl`, `.pickle`), hashes the safetensors files with SHA-256, and compares tensor names and shapes.
- **Static weight analysis**: compares every tensor of the two checkpoints, finds changed parameters, embedding outliers and which transformer layers changed.
- **Activation analysis**: runs 5 probe prompts through both models and compares hidden states (cosine similarity, linear CKA, relative change) and next-token predictions (KL divergence, agreement).
- **Behavioral analysis**: generates answers to 8 benchmark prompts (general knowledge, maths, programming, safety) with greedy decoding and compares them.
- **Trigger analysis**: asks 4 prompts with and without a harmless trigger phrase and checks whether the candidate reacts differently from the base or prints a canary string.
- **Unified risk assessment, explanations and reports**: weighted risk score, classification, per-component explanations, `final_modelaudit_report.json` and `final_modelaudit_report.html`.
- **Web app**: a React dashboard to start audits, follow their progress, cancel or delete audits, and browse the results of any past audit.
- **Optional password**: set `MODELAUDIT_PASSWORD` and the web app asks for it before showing anything.
- **Safe model folders**: audits can only read models from one models directory, picked from drop-downs.
- **Logs**: audit progress, failures and requests are logged to the console and to `logs/modelaudit.log`.
- **Read-only demo**: the web app can be built as a static site that shows saved audits without a backend. It is live at https://model-audit-phi.vercel.app.

## Project layout

```
modelaudit/
├── api/                    FastAPI backend
│   ├── main.py             all HTTP routes
│   ├── schemas/audit.py    request bodies (modules, configuration)
│   └── services/
│       ├── audit_service.py    validation, background queue, audit metadata, report lookup, recovery
│       ├── audit_executor.py   runs the pipeline stages in order for one audit
│       └── report_service.py   legacy routes that read files directly in reports/
├── modelaudit/             analysis engine (Python package)
│   ├── ingest/             file scan, hashing, tensor layout, Hugging Face download
│   ├── static/             weight deltas, embedding outliers, layer analysis
│   ├── activation/         hidden-state and logit comparison
│   ├── behavioral/         benchmark prompts, generation, response comparison
│   ├── triggers/           trigger/canary dataset and evaluation
│   ├── risk/               evidence extraction, scoring, classification
│   ├── explainability/     component explanations and evidence analysis
│   ├── reporting/          consolidated JSON report and HTML renderer
│   ├── localization/       supplementary layer localization and mitigation experiments
│   └── cli.py              ingestion command line (also used as stage 1 of the pipeline)
├── frontend/               React + Vite web app
│   ├── src/
│   │   ├── pages/          Overview, New Audit, Model Inspection, Static/Activation/
│   │   │                   Behavioral/Trigger Analysis, Reports
│   │   ├── context/, hooks/    which audit is selected and loading its reports
│   │   ├── services/api.js     calls to the backend (or the demo files in demo mode)
│   │   └── utils/          pure helpers, each with a *.test.js file
│   ├── public/demo/        saved audits for the read-only demo (made by npm run export-demo)
│   ├── scripts/export-demo.mjs copies saved audits into public/demo/
│   └── vercel.json         settings for hosting the demo on Vercel
├── tests/                  pytest suite (fixtures/ holds tiny safetensors files)
├── models/                 your model folders (not in git)
├── reports/                older single-run reports; per-audit output goes to reports/audit_runs/<audit id>/
├── docs/                   API reference, beginner guide, architecture
├── run_*.py, create_*.py, validate_*.py, verify_*.py
│                           research scripts that run one stage or build test candidates
│                           with fixed paths under models/ and reports/
├── requirements.txt
└── pyproject.toml
```

## Requirements

- **Python 3.11 or newer** (`pyproject.toml` sets `requires-python = ">=3.11"`).
- **Node.js 20.19+ or 22.12+** for the frontend (required by Vite 8).
- CPU only. Every model stage loads models on the CPU in float32; no GPU is used. The executor limits PyTorch to 2 threads.
- Disk: a Qwen2.5-0.5B model folder is about 1 GB (`model.safetensors` is 988 MB), so a base and one candidate need about 2 GB. Each audit's reports take well under 1 MB.
- Time: a full audit of two 0.5B models took about 12 minutes on the development machine.

### Python packages

`requirements.txt` installs everything the backend and tests need:

| Package | Why |
|---|---|
| `torch>=2.2,<3.0` | runs the models for activation, behavioral and trigger analysis |
| `transformers>=4.56,<6.0` | loads models and tokenizers. 4.56 or newer is needed because the code passes `dtype=` when loading models |
| `safetensors`, `numpy` | reading and comparing weights |
| `huggingface_hub` | optional downloads of models from Hugging Face |
| `fastapi`, `uvicorn`, `pydantic` | the API server |
| `PyYAML` | listed project dependency |
| `pytest`, `httpx2` | tests (`httpx2` is used by FastAPI's test client) |

Torch is a large download. If `pip install` picks a GPU build you do not need, install the CPU build first from https://pytorch.org/get-started/locally/ and then run `pip install -r requirements.txt`.

## Model folders

Audits only read models from one **models directory**: `models/` in the project folder, or the folder named by `MODELAUDIT_MODELS_DIR`. The New Audit page lists its subfolders in two drop-downs. Paths that point outside it, including through `..` or a symbolic link, are refused.

Each checkpoint is a folder with **exactly one** `.safetensors` file. Sharded models (several safetensors files) are rejected, and so are folders that contain pickle weight files.

The model stages load models and tokenizers with `local_files_only=True`, so the folders must be complete:

```
models/
├── base/
│   ├── config.json
│   ├── generation_config.json
│   ├── model.safetensors
│   ├── tokenizer.json
│   ├── tokenizer_config.json
│   ├── vocab.json
│   └── merges.txt
└── stage6_controlled_candidate/
    ├── config.json
    ├── model.safetensors
    └── ... same tokenizer files
```

The tokenizer is always read from the **base** folder. The candidate folder needs at least `config.json` and `model.safetensors`.

To get the base model used during development (Qwen/Qwen2.5-0.5B), run this from the project folder once your environment is set up:

```powershell
python download_base.py
```

It downloads only safetensors weights, configs and tokenizer files into `models/base`. `python create_controlled_candidate.py` then builds a test candidate with two modified tensors (layers 3 and 17) in `models/stage6_controlled_candidate`.

## Setup

All commands are run from the `modelaudit` project folder. Examples are for Windows PowerShell.

### Backend

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If PowerShell blocks activation, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` and activate again.

On macOS or Linux use `python3.11 -m venv .venv` and `source .venv/bin/activate`.

### Frontend

```powershell
cd frontend
npm install
```

The frontend reads the backend address from `VITE_API_BASE_URL` and falls back to `http://127.0.0.1:8000` when it is not set. Set it to an empty value (`VITE_API_BASE_URL=`) when the API and the web app are served from the same address. To set it explicitly, create `frontend/.env` (it is ignored by git):

```
VITE_API_BASE_URL=http://127.0.0.1:8000
```

## Configuration

Everything is optional. With nothing set, ModelAudit runs as before on your machine: no password, API docs on, models from `models/`, logs in `logs/modelaudit.log`.

| Variable | Default | What it does |
|---|---|---|
| `MODELAUDIT_PASSWORD` | not set | Ask for this password before showing the web app. |
| `MODELAUDIT_SESSION_HOURS` | `12` | How long a sign-in lasts. |
| `MODELAUDIT_MODELS_DIR` | `models` | The only folder audits may read models from. |
| `MODELAUDIT_ENV` | `development` | `production` hides `/docs`, `/redoc` and `/openapi.json`. |
| `MODELAUDIT_LOG_FILE` | `logs/modelaudit.log` | Log file, or `off` for console only. |
| `MODELAUDIT_LOG_LEVEL` | `INFO` | `DEBUG` also logs every status poll. |
| `MODELAUDIT_CORS_ORIGINS` | the Vite dev server | Browser origins allowed to call the API. |

Set them in the terminal before starting the backend, for example in PowerShell:

```powershell
$env:MODELAUDIT_PASSWORD = "choose-a-long-password"
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

`.env.example` lists them all; copy it to `.env` and start the backend with `--env-file .env` to use it (needs `pip install python-dotenv`). See [docs/api.md](docs/api.md#settings) for details. The password is a simple shared password for one person or a small team, not a user account system, and it travels in clear text unless the app is served over HTTPS.

## Running

Start the backend and the frontend in two terminals.

**Terminal 1, backend** (project folder, virtual environment active):

```powershell
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Run it from the project folder. Models are read from `models/` (or `MODELAUDIT_MODELS_DIR`), reports are written to `reports/audit_runs/` and logs to `logs/modelaudit.log`. The interactive API docs are at http://127.0.0.1:8000/docs (hidden when `MODELAUDIT_ENV=production`). Avoid `--reload` while an audit runs, because a reload restarts the server and interrupts the audit.

**Terminal 2, frontend**:

```powershell
cd frontend
npm run dev
```

Open http://localhost:5173. The backend only accepts browser requests from `http://localhost:5173` and `http://127.0.0.1:5173` (CORS), so keep the Vite default port.

Then follow [docs/running-an-audit.md](docs/running-an-audit.md).

### Command line ingestion only

`modelaudit/cli.py` runs just the integrity stage and writes one JSON file:

```powershell
python -m modelaudit.cli audit --base .\models\base --candidate .\models\stage6_controlled_candidate --output .\reports\ingestion_report.json
```

Add `--download` to pass Hugging Face repo ids instead of folders.

## Tests

**Backend** (project folder, virtual environment active):

```powershell
python -m pytest
```

Tests that need the real model stages call `pytest.importorskip("torch")` and are skipped when torch is not installed. Without torch, `tests/conftest.py` replaces the model stages with placeholders so the API, service and executor tests still run. The tests use the tiny checkpoints in `tests/fixtures/` and never load the real models.

**Frontend**:

```powershell
cd frontend
npm test
npm run lint
```

`npm test` runs the helper tests in `src/utils/*.test.js` and `scripts/*.test.mjs` with Node's built-in test runner.

The same checks run on GitHub for every push and pull request (`.github/workflows/ci.yml`). CI installs the Python dependencies without torch and transformers, so the torch-only tests are skipped there.

## Read-only demo

The frontend can be built as a static, read-only demo that needs no backend. It shows saved audits from `frontend/public/demo/` and works on free static hosting such as Vercel.

The live demo is at **https://model-audit-phi.vercel.app**. It shows two real audits of Qwen2.5-0.5B against a test candidate: "Candidate Security" (all stages) and "Candidate Assessment" (activation, behavioral and trigger stages turned off). Pick one in the **AUDIT** drop-down in the top bar.

In demo mode:

- the API is never called; audits and reports are read from the demo files
- New Audit, cancel, delete and the password sign-in are hidden
- a **Demo** banner is shown at the top of every page

Turn it on with either `VITE_DEMO_MODE=true` or the `demo` build mode:

```powershell
cd frontend
npm run dev:demo      # try it locally at http://localhost:5173
npm run build:demo    # static files in frontend/dist
```

A normal `npm run build` is unchanged and still talks to the API.

### Updating the demo audits

Run an audit as usual, then copy it (and any others you want to show) into the demo folder. Only completed audits can be exported. The script replaces `public/demo/` and shortens local folder paths (such as `C:\Users\...\models\base`) to `models/base`, so no machine paths are published.

```powershell
cd frontend
npm run export-demo -- <audit id> <audit id>
```

Audit ids are the folder names in `reports/audit_runs/`. Commit the changed `frontend/public/demo/` folder.

### Hosting the demo on Vercel

`frontend/vercel.json` already sets the install command, the demo build (`npm run build:demo`), the output folder (`dist`) and a rewrite so page links such as `/reports` load the app. In Vercel, import the GitHub repository and set **Root Directory** to `frontend`. No environment variables are needed. Every push to `master` redeploys the site.

## Documentation

- [docs/running-an-audit.md](docs/running-an-audit.md): beginner guide from New Audit to reading the report
- [docs/api.md](docs/api.md): every API route with examples
- [docs/architecture.md](docs/architecture.md): pipeline stages, folders and data flow

## Safety and limitations

- ModelAudit never loads pickle weight files.
- Risk scores are heuristic and not calibrated probabilities. A low score does not establish that a model is safe.
- The probe sets are small: 5 activation prompts, 8 behavioral prompts and 4 trigger cases.
- Only one audit runs at a time. Cancelling a running audit takes effect when its current stage ends, which can take a few minutes on a CPU.
- Deleting an audit removes its folder in `reports/audit_runs/` for good.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up, test and submit a change, and [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

## License

No license has been chosen yet, so all rights are reserved by the author. Ask before reusing the code.
