from pathlib import Path
from modelaudit.ingest.hf_fetch import fetch_hf_model

destination = Path("models/base")

fetch_hf_model(
    repo_id="Qwen/Qwen2.5-0.5B",
    destination=destination
)

print("Base model downloaded successfully.")