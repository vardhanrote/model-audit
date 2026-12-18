from pathlib import Path
from huggingface_hub import snapshot_download

ALLOW_PATTERNS = [
    "*.safetensors", "*.safetensors.index.json",
    "config.json", "generation_config.json",
    "tokenizer.json", "tokenizer_config.json",
    "special_tokens_map.json", "vocab.json", "merges.txt",
    "tokenizer.model", "spiece.model", "added_tokens.json",
    "README.md",
]

def fetch_hf_model(repo_id: str, destination: Path, revision: str | None = None) -> Path:
    """Download only safe tensor weights and model metadata; never request pickle weights."""
    destination.mkdir(parents=True, exist_ok=True)
    snapshot_download(
        repo_id=repo_id,
        revision=revision,
        local_dir=str(destination),
        allow_patterns=ALLOW_PATTERNS,
        ignore_patterns=["*.bin", "*.pt", "*.pth", "*.ckpt", "*.pkl", "*.pickle"],
    )
    return destination
