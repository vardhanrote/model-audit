import shutil
from pathlib import Path

from safetensors import safe_open
from safetensors.torch import load_file, save_file


def revert_selected_layers(
    base_checkpoint,
    candidate_checkpoint,
    output_checkpoint,
    selected_layers
):

    selected_layers = set(selected_layers)

    print("Loading candidate checkpoint...")

    candidate_state = load_file(
        str(candidate_checkpoint),
        device="cpu"
    )

    restored = []

    with safe_open(
        str(base_checkpoint),
        framework="pt",
        device="cpu"
    ) as base_file:

        base_keys = set(base_file.keys())
        candidate_keys = set(candidate_state.keys())

        if base_keys != candidate_keys:
            raise ValueError("Base and candidate tensor keys differ.")

        for key in sorted(base_keys):

            parts = key.split(".")

            if "layers" not in parts:
                continue

            index = parts.index("layers") + 1

            if index >= len(parts):
                continue

            try:
                layer_index = int(parts[index])
            except ValueError:
                continue

            if layer_index in selected_layers:

                candidate_state[key] = (
                    base_file.get_tensor(key).clone()
                )

                restored.append(key)

    if not restored:
        raise RuntimeError("No tensors were restored.")

    output_checkpoint = Path(output_checkpoint)
    output_checkpoint.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    print("Saving mitigated checkpoint...")

    save_file(
        candidate_state,
        str(output_checkpoint),
        metadata={"format": "pt"}
    )

    print("\nMITIGATION SUMMARY")
    print("-" * 40)
    print("Selected layers:", sorted(selected_layers))
    print("Restored tensors:", len(restored))
    print("Output:", output_checkpoint)

    return restored


def create_mitigated_model_directory(
    candidate_dir,
    base_checkpoint,
    output_dir,
    selected_layers
):

    candidate_dir = Path(candidate_dir)
    output_dir = Path(output_dir)

    if output_dir.exists():
        raise FileExistsError(
            f"{output_dir} already exists. Rename it before retrying."
        )

    candidate_files = list(
        candidate_dir.glob("*.safetensors")
    )

    if len(candidate_files) != 1:
        raise FileNotFoundError(
            "Expected exactly one candidate safetensors file."
        )

    shutil.copytree(
        candidate_dir,
        output_dir
    )

    output_checkpoint = (
        output_dir / candidate_files[0].name
    )

    try:
        revert_selected_layers(
            base_checkpoint=base_checkpoint,
            candidate_checkpoint=candidate_files[0],
            output_checkpoint=output_checkpoint,
            selected_layers=selected_layers
        )

    except Exception:
        shutil.rmtree(output_dir)
        raise

    print("\nMitigated model created at:", output_dir)