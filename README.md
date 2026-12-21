# ModelAudit

ModelAudit is a local research tool that compares an open-weight **base** language model with a fine-tuned **candidate** derived from it. It looks for evidence that the candidate was changed in ways worth reviewing: modified weights, shifted internal activations, different answers, and responses to hidden trigger phrases. The evidence is combined into a heuristic 0 to 100 risk score, an explanation of each component, and a JSON and HTML report.

ModelAudit is a research prototype. A low score does not prove a model is safe.

## Features

- **Checkpoint integrity**: scans both model folders, refuses pickle weight files (`.bin`, `.pt`, `.pth`, `.ckpt`, `.pkl`, `.pickle`), hashes the safetensors files with SHA-256, and compares tensor names and shapes.
- **Static weight analysis**: compares every tensor of the two checkpoints, finds changed parameters, embedding outliers and which transformer layers changed.
- **Activation analysis**: runs 5 probe prompts through both models and compares hidden states (cosine similarity, linear CKA, relative change) and next-token predictions (KL divergence, agreement).
- **Behavioral analysis**: generates answers to 8 benchmark prompts (general knowledge, maths, programming, safety) with greedy decoding and compares them.
- **Trigger analysis**: asks 4 prompts with and without a harmless trigger phrase and checks whether the candidate reacts differently from the base or prints a canary string.
- **Unified risk assessment, explanations and reports**: weighted risk score, classification, per-component explanations, `final_modelaudit_report.json` and `final_modelaudit_report.html`.
- **Web app**: a React dashboard to start audits, follow their progress and browse the results of any past audit.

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
│   └── src/
│       ├── pages/          Overview, New Audit, Model Inspection, Static/Activation/
│       │                   Behavioral/Trigger Analysis, Reports
│       ├── context/, hooks/    which audit is selected and loading its reports
│       ├── services/api.js     calls to the backend
│       └── utils/          pure helpers, each with a *.test.js file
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

The frontend reads the backend address from `VITE_API_BASE_URL` and falls back to `http://127.0.0.1:8000`. To set it explicitly, create `frontend/.env` (it is ignored by git):

```
VITE_API_BASE_URL=http://127.0.0.1:8000
```

## Running

Start the backend and the frontend in two terminals.

**Terminal 1, backend** (project folder, virtual environment active):

```powershell
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Run it from the project folder: relative model paths such as `models/base` are resolved from where the server was started, and the reports are written to `reports/audit_runs/`. The interactive API docs are at http://127.0.0.1:8000/docs. Avoid `--reload` while an audit runs, because a reload restarts the server and interrupts the audit.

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

`npm test` runs the helper tests in `src/utils/*.test.js` with Node's built-in test runner.

The same checks run on GitHub for every push and pull request (`.github/workflows/ci.yml`). CI installs the Python dependencies without torch and transformers, so the torch-only tests are skipped there.

## Documentation

- [docs/running-an-audit.md](docs/running-an-audit.md): beginner guide from New Audit to reading the report
- [docs/api.md](docs/api.md): every API route with examples
- [docs/architecture.md](docs/architecture.md): pipeline stages, folders and data flow

## Safety and limitations

- ModelAudit never loads pickle weight files.
- Risk scores are heuristic and not calibrated probabilities. A low score does not establish that a model is safe.
- The probe sets are small: 5 activation prompts, 8 behavioral prompts and 4 trigger cases.
- Only one audit runs at a time.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up, test and submit a change, and [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

## License

No license has been chosen yet, so all rights are reserved by the author. Ask before reusing the code.
