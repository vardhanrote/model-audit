import shutil

from pathlib import Path

import torch

from safetensors.torch import load_file, save_file


BASE_DIR = Path("models/base")

OUTPUT_DIR = Path(
    "models/stage6_controlled_candidate"
)

MODIFIED_TENSORS = [

    "model.layers.3.self_attn.o_proj.weight",

    "model.layers.17.mlp.down_proj.weight"

]


def main():

    print("\nModelAudit: Controlled Candidate Generation")

    print("=" * 55)

    # -----------------------------------------
    # 1. Validate base model
    # -----------------------------------------

    if not BASE_DIR.exists():

        raise FileNotFoundError(
            "Base model directory does not exist."
        )

    base_files = list(
        BASE_DIR.glob("*.safetensors")
    )

    if len(base_files) != 1:

        raise ValueError(
            "This implementation expects exactly "
            "one safetensors checkpoint."
        )

    if OUTPUT_DIR.exists():

        raise FileExistsError(
            f"{OUTPUT_DIR} already exists. "
            "Rename or archive it before running again."
        )

    base_file = base_files[0]

    print(f"\nBase checkpoint: {base_file}")

    # -----------------------------------------
    # 2. Load checkpoint
    # -----------------------------------------

    print("\nLoading model weights...")

    tensors = load_file(
        str(base_file),
        device="cpu"
    )

    # -----------------------------------------
    # 3. Modify selected tensors
    # -----------------------------------------

    modified_summary = []

    for tensor_name in MODIFIED_TENSORS:

        if tensor_name not in tensors:

            raise KeyError(
                f"Tensor not found: {tensor_name}"
            )

        original = tensors[tensor_name]

        modified = original.clone()

        if modified.ndim != 2:

            raise ValueError(
                f"Expected a matrix: {tensor_name}"
            )

        original_block = original[:8, :8].clone()

        changed_block = (
            original_block.float() + 0.5
        ).to(original.dtype)

        modified[:8, :8] = changed_block

        changed_count = int(
            torch.count_nonzero(
                original != modified
            ).item()
        )

        if changed_count == 0:

            raise RuntimeError(
                f"No changes were produced for {tensor_name}"
            )

        tensors[tensor_name] = modified

        modified_summary.append({

            "tensor": tensor_name,

            "changed_parameters": changed_count,

            "shape": list(original.shape)

        })

        print(
            f"Modified: {tensor_name}"
        )

        print(
            f"Changed parameters: {changed_count}"
        )

    # -----------------------------------------
    # 4. Create candidate directory
    # -----------------------------------------

    print("\nCopying model configuration...")

    shutil.copytree(
        BASE_DIR,
        OUTPUT_DIR
    )

    # -----------------------------------------
    # 5. Save modified checkpoint
    # -----------------------------------------

    output_file = (
        OUTPUT_DIR / base_file.name
    )

    print("\nSaving controlled candidate...")

    save_file(

        tensors,

        str(output_file),

        metadata={"format": "pt"}

    )

    print("\nControlled candidate created.")

    print(f"Location: {OUTPUT_DIR.resolve()}")

    print("\nMODIFICATION SUMMARY")

    print("-" * 45)

    for item in modified_summary:

        print(item)

    print("\nKnown modified layers: [3, 17]")


if __name__ == "__main__":

    main()