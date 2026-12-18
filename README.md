# ModelAudit

ModelAudit is a research prototype for comparing an open-weight base language model with a fine-tuned derivative. It combines weight-level evidence with behavioral tests to produce an explainable model supply-chain risk report.

## Current status

**Milestone 1 — ingestion and lineage (starter implementation)**

- Accepts local model directories or Hugging Face model IDs.
- Downloads only `safetensors` weights plus model configuration/tokenizer metadata.
- Flags pickle-based weight files rather than loading them.
- Computes SHA-256 hashes for model files.
- Reads `base_model` metadata when available.
- Compares tensor names and shapes, while reporting likely vocabulary-size differences separately.
- Writes a machine-readable JSON report.

This is an early research tool, not a certification that a model is safe.

## Requirements

- Python 3.11 recommended.
- Windows, macOS, or Linux.
- For this milestone, CPU and ordinary RAM are sufficient.
- Do not start with a 7B/8B model on a laptop. Begin with tiny local test fixtures, then small Hugging Face models.

## Setup (Windows PowerShell)

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

If PowerShell blocks activation, run:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

## Run

Audit two already-downloaded model directories:

```powershell
python -m modelaudit.cli audit --base .\models\base --candidate .\models\candidate --output .\reports\first_audit.json
```

Or fetch both from Hugging Face first:

```powershell
python -m modelaudit.cli audit --base Qwen/Qwen2.5-0.5B --candidate YOUR_ORG/YOUR_FINETUNE --output .\reports\first_audit.json --download
```

The `--download` option downloads only files matching the safetensors/config/tokenizer allowlist. Some repositories may require authentication or gated access.

## Report interpretation

- `lineage.metadata_base_model`: the candidate model card's declared base model, if available. This is a claim, not proof.
- `tensor_compatibility`: exact matching tensor names/shapes and mismatches.
- `vocab_related_mismatches`: mismatches that may be explained by added tokens or vocabulary resizing. They still require review.
- `sha256`: reproducibility hashes for the files inspected.
- `pickle_files_found`: files that should be reviewed by a separate scanner. ModelAudit never loads them.

## Safety and limitations

- Never load untrusted pickle-based model files.
- This milestone does not detect backdoors or establish model safety.
- Matching tensor shapes do not prove model lineage.
- The next milestones add streamed weight deltas, behavioral evaluation, activation comparisons, trigger testing, localization, scoring, and HTML reporting.
