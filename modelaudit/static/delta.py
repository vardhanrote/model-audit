import numpy as np
import torch

from safetensors import safe_open


EPSILON = 1e-12

# Smaller chunks reduce peak temporary memory.
CHUNK_ROWS = 64


def calculate_tensor_delta(
    base_slice,
    candidate_slice,
    shape
):
    """
    Calculate tensor differences using memory-controlled chunks.

    Supports NumPy arrays and PyTorch tensors, including
    float16, bfloat16 and float32 checkpoint weights.
    """

    total_elements = int(np.prod(shape))

    if total_elements == 0:
        raise ValueError("Cannot analyze an empty tensor.")

    base_norm_sq = 0.0
    delta_norm_sq = 0.0
    changed_elements = 0

    rows = shape[0] if len(shape) > 0 else 1

    for start in range(0, rows, CHUNK_ROWS):

        end = min(start + CHUNK_ROWS, rows)

        if len(shape) == 0:
            base_chunk = base_slice
            candidate_chunk = candidate_slice
        else:
            base_chunk = base_slice[start:end]
            candidate_chunk = candidate_slice[start:end]

        # Convert only the current chunk.
        if not isinstance(base_chunk, torch.Tensor):
            base_chunk = torch.as_tensor(
                np.asarray(base_chunk)
            )

        if not isinstance(candidate_chunk, torch.Tensor):
            candidate_chunk = torch.as_tensor(
                np.asarray(candidate_chunk)
            )

        base_chunk = base_chunk.to(
            dtype=torch.float32
        )

        candidate_chunk = candidate_chunk.to(
            dtype=torch.float32
        )

        # Calculate differences.
        delta = candidate_chunk - base_chunk

        # Accumulate squared norms using float64 accumulation,
        # without explicitly converting entire chunks to float64.
        base_norm_sq += torch.sum(
            base_chunk.square(),
            dtype=torch.float64
        ).item()

        delta_norm_sq += torch.sum(
            delta.square(),
            dtype=torch.float64
        ).item()

        # Direct comparison avoids another subtraction operation.
        changed_elements += torch.count_nonzero(
            candidate_chunk != base_chunk
        ).item()

        del base_chunk
        del candidate_chunk
        del delta

    base_norm = np.sqrt(base_norm_sq)
    delta_norm = np.sqrt(delta_norm_sq)

    relative_change = delta_norm / (
        base_norm + EPSILON
    )

    changed_percentage = (
        changed_elements / total_elements
    ) * 100.0

    return {
        "total_parameters": total_elements,
        "changed_parameters": int(changed_elements),
        "changed_percentage": float(changed_percentage),
        "base_frobenius_norm": float(base_norm),
        "delta_frobenius_norm": float(delta_norm),
        "relative_change": float(relative_change)
    }


def compare_models(
    base_path,
    candidate_path,
    progress_callback=None
):
    """
    Compare corresponding tensors in two safetensors files.

    Reports progress after each tensor.
    """

    results = {}

    with safe_open(
        str(base_path),
        framework="pt",
        device="cpu"
    ) as base_file:

        with safe_open(
            str(candidate_path),
            framework="pt",
            device="cpu"
        ) as candidate_file:

            base_keys = set(base_file.keys())
            candidate_keys = set(candidate_file.keys())

            common_keys = sorted(
                base_keys.intersection(candidate_keys)
            )

            total_tensors = len(common_keys)

            if total_tensors == 0:
                raise ValueError(
                    "No matching tensors found between checkpoints."
                )

            skipped_tensors = []

            for index, key in enumerate(common_keys, start=1):

                base_slice = base_file.get_slice(key)
                candidate_slice = candidate_file.get_slice(key)

                base_shape = tuple(
                    base_slice.get_shape()
                )

                candidate_shape = tuple(
                    candidate_slice.get_shape()
                )

                if base_shape != candidate_shape:

                    skipped_tensors.append(key)

                    continue

                result = calculate_tensor_delta(
                    base_slice,
                    candidate_slice,
                    base_shape
                )

                result["shape"] = list(base_shape)

                results[key] = result

                message = (
                    f"Static comparison: "
                    f"{index}/{total_tensors} tensors | "
                    f"{key}"
                )

                print(message, flush=True)

                if progress_callback:
                    progress_callback(
                        index,
                        total_tensors,
                        key
                    )

            print(
                f"\nCompared {len(results)} tensors. "
                f"Skipped {len(skipped_tensors)} incompatible tensors.",
                flush=True
            )

    return results