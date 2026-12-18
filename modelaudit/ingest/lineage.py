import json
from pathlib import Path
from safetensors import safe_open

def read_declared_base_model(model_dir: Path) -> str | None:
    """Read common Hugging Face model-card metadata without executing repository code."""
    readme = model_dir / "README.md"
    if not readme.exists():
        return None
    text = readme.read_text(encoding="utf-8", errors="replace")
    # Hugging Face model cards use YAML front matter.
    if not text.startswith("---"):
        return None
    end = text.find("\n---", 3)
    if end == -1:
        return None
    front_matter = text[3:end]
    try:
        import yaml
        metadata = yaml.safe_load(front_matter) or {}
        value = metadata.get("base_model")
        if isinstance(value, list):
            return ", ".join(map(str, value))
        return str(value) if value else None
    except Exception:
        # Avoid making YAML a hard dependency; report unavailable if parsing fails.
        return None

def _tensor_shapes(model_dir: Path) -> dict[str, tuple[int, ...]]:
    shapes = {}
    for path in sorted(model_dir.rglob("*.safetensors")):
        with safe_open(str(path), framework="np") as sf:
            for key in sf.keys():
                if key in shapes:
                    raise ValueError(f"Duplicate tensor key across safetensors files: {key}")
                shapes[key] = tuple(sf.get_slice(key).get_shape())
    return shapes

def compare_tensor_layouts(base_dir: Path, candidate_dir: Path) -> dict:
    base = _tensor_shapes(base_dir)
    candidate = _tensor_shapes(candidate_dir)

    common = sorted(set(base) & set(candidate))
    shape_mismatches = [
        {"name": key, "base_shape": list(base[key]), "candidate_shape": list(candidate[key])}
        for key in common if base[key] != candidate[key]
    ]
    base_only = sorted(set(base) - set(candidate))
    candidate_only = sorted(set(candidate) - set(base))

    vocab_related = []
    other_mismatches = []
    for item in shape_mismatches:
        name = item["name"].lower()
        if any(term in name for term in ("embed_tokens", "word_embeddings", "lm_head", "wte")):
            vocab_related.append(item)
        else:
            other_mismatches.append(item)

    return {
        "base_tensor_count": len(base),
        "candidate_tensor_count": len(candidate),
        "matching_name_and_shape_count": sum(base[k] == candidate[k] for k in common),
        "base_only_tensor_names": base_only,
        "candidate_only_tensor_names": candidate_only,
        "vocab_related_mismatches": vocab_related,
        "other_shape_mismatches": other_mismatches,
        "exact_layout_match": not base_only and not candidate_only and not shape_mismatches,
    }

def read_config(model_dir: Path) -> dict:
    path = model_dir / "config.json"
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {"_error": "config.json is not valid JSON"}
