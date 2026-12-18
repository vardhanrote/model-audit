from pathlib import Path

SAFE_WEIGHT_SUFFIXES = {".safetensors"}
PICKLE_SUFFIXES = {".bin", ".pt", ".pth", ".ckpt", ".pkl", ".pickle"}

def inspect_files(model_dir: Path) -> dict:
    all_files = sorted(p for p in model_dir.rglob("*") if p.is_file())
    safe_weights = [p for p in all_files if p.suffix.lower() in SAFE_WEIGHT_SUFFIXES]
    pickle_files = [p for p in all_files if p.suffix.lower() in PICKLE_SUFFIXES]
    return {
        "safetensors_files": [str(p.relative_to(model_dir)) for p in safe_weights],
        "pickle_files_found": [str(p.relative_to(model_dir)) for p in pickle_files],
        "other_files": [
            str(p.relative_to(model_dir)) for p in all_files
            if p.suffix.lower() not in SAFE_WEIGHT_SUFFIXES | PICKLE_SUFFIXES
        ],
        "has_safetensors": bool(safe_weights),
        "has_pickle_weights": bool(pickle_files),
    }
