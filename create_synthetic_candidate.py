import shutil

from pathlib import Path


BASE_DIR = Path("models/base")

CANDIDATE_DIR = Path(
    "models/synthetic_candidate"
)

CANDIDATE_DIR.mkdir(
    parents=True,
    exist_ok=True
)


print("Creating candidate model...")

source = BASE_DIR / "model.safetensors"

destination = CANDIDATE_DIR / "model.safetensors"

shutil.copy2(
    source,
    destination
)

for filename in [
    "config.json",
    "tokenizer.json",
    "tokenizer_config.json"
]:

    source_file = BASE_DIR / filename

    if source_file.exists():

        shutil.copy2(
            source_file,
            CANDIDATE_DIR / filename
        )


print("Candidate model created successfully.")

print("The candidate is an exact copy of the base model.")

print("This is an ingestion and zero-delta validation fixture.")