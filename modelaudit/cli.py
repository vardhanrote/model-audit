import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from modelaudit.ingest.hf_fetch import fetch_hf_model
from modelaudit.ingest.hashing import sha256_file
from modelaudit.ingest.scan import inspect_files
from modelaudit.ingest.lineage import (
    compare_tensor_layouts, read_config, read_declared_base_model,
)

def resolve_model(value: str, label: str, download: bool, cache: Path) -> Path:
    path = Path(value)
    if path.exists():
        if not path.is_dir():
            raise ValueError(f"{label} path must be a directory: {path}")
        return path.resolve()
    if not download:
        raise ValueError(
            f"{label} '{value}' is not a local directory. Use --download for a Hugging Face repo ID."
        )
    destination = cache / label
    return fetch_hf_model(value, destination)

def audit(base_dir: Path, candidate_dir: Path) -> dict:
    base_scan = inspect_files(base_dir)
    candidate_scan = inspect_files(candidate_dir)

    for label, scan in (("base", base_scan), ("candidate", candidate_scan)):
        if scan["pickle_files_found"]:
            raise ValueError(
                f"{label} model contains pickle-based weight files: "
                f"{scan['pickle_files_found']}. ModelAudit will not load them. "
                "Run a separate modelscan/picklescan pre-check and obtain safetensors weights."
            )
        if not scan["has_safetensors"]:
            raise ValueError(f"{label} model has no .safetensors weights.")

    def hashes(folder):
        return {
            str(p.relative_to(folder)): sha256_file(p)
            for p in sorted(folder.rglob("*"))
            if p.is_file() and p.suffix.lower() == ".safetensors"
        }

    declared = read_declared_base_model(candidate_dir)
    return {
        "tool": "ModelAudit",
        "schema_version": "0.1",
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "status": "INGESTION_COMPLETE_REQUIRES_REVIEW",
        "base_model": {
            "source": str(base_dir),
            "config": read_config(base_dir),
            "file_scan": base_scan,
            "safetensors_sha256": hashes(base_dir),
        },
        "candidate_model": {
            "source": str(candidate_dir),
            "config": read_config(candidate_dir),
            "declared_base_model": declared,
            "file_scan": candidate_scan,
            "safetensors_sha256": hashes(candidate_dir),
        },
        "lineage": {
            "metadata_base_model": declared,
            "metadata_claim_matches_base_path_name": (
                declared == base_dir.name or declared == str(base_dir)
                if declared else None
            ),
            "note": "Model-card metadata is an unverified claim; tensor layout is supporting evidence only.",
        },
        "tensor_compatibility": compare_tensor_layouts(base_dir, candidate_dir),
        "limitations": [
            "Matching tensor names and shapes do not prove model lineage.",
            "Vocabulary-related shape mismatches may be caused by added tokens.",
            "This report does not establish behavioral safety or detect all backdoors.",
        ],
    }

def main():
    parser = argparse.ArgumentParser(prog="modelaudit", description="Compare base and fine-tuned model artifacts.")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("audit", help="Run safe ingestion, hashing, and tensor-layout comparison.")
    p.add_argument("--base", required=True, help="Local directory or Hugging Face repo ID.")
    p.add_argument("--candidate", required=True, help="Local directory or Hugging Face repo ID.")
    p.add_argument("--output", default="reports/ingestion_report.json")
    p.add_argument("--download", action="store_true", help="Download Hugging Face IDs using a safetensors-only allowlist.")
    p.add_argument("--cache", default="models/downloaded")
    args = parser.parse_args()

    cache = Path(args.cache)
    base_dir = resolve_model(args.base, "base", args.download, cache)
    candidate_dir = resolve_model(args.candidate, "candidate", args.download, cache)
    result = audit(base_dir, candidate_dir)

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(f"Audit report written to: {output.resolve()}")
    print(f"Tensor layout exact match: {result['tensor_compatibility']['exact_layout_match']}")
    print("Reminder: ingestion success is not a safety verdict.")

if __name__ == "__main__":
    main()
