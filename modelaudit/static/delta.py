import numpy as np
import torch

from safetensors import safe_open


EPSILON = 1e-12
CHUNK_ROWS = 256


def to_torch_float32(data):
    """
    Convert NumPy arrays or PyTorch tensors to float32.
    """

    if isinstance(data, torch.Tensor):

        return data.to(dtype=torch.float32)

    return torch.as_tensor(
        np.asarray(data),
        dtype=torch.float32
    )


def calculate_tensor_delta(
    base_slice,
    candidate_slice,
    shape
):
    """
    Calculate tensor differences.

    Supports:
    - NumPy arrays
    - PyTorch tensors
    - Float16
    - BFloat16
    - Float32
    """

    total_elements = int(np.prod(shape))

    base_norm_sq = 0.0
    delta_norm_sq = 0.0

    changed_elements = 0

    rows = shape[0] if len(shape) > 0 else 1

    for start in range(0, rows, CHUNK_ROWS):

        end = min(
            start + CHUNK_ROWS,
            rows
        )

        if len(shape) == 0:

            base_chunk = base_slice

            candidate_chunk = candidate_slice

        else:

            base_chunk = base_slice[start:end]

            candidate_chunk = candidate_slice[start:end]

        base_chunk = to_torch_float32(
            base_chunk
        )

        candidate_chunk = to_torch_float32(
            candidate_chunk
        )

        delta = candidate_chunk - base_chunk

        base_norm_sq += torch.sum(
            base_chunk.double() ** 2
        ).item()

        delta_norm_sq += torch.sum(
            delta.double() ** 2
        ).item()

        changed_elements += torch.count_nonzero(
            delta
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
    ) * 100

    return {

        "total_parameters": total_elements,

        "changed_parameters": int(
            changed_elements
        ),

        "changed_percentage": float(
            changed_percentage
        ),

        "base_frobenius_norm": float(
            base_norm
        ),

        "delta_frobenius_norm": float(
            delta_norm
        ),

        "relative_change": float(
            relative_change
        )

    }


def compare_models(
    base_path,
    candidate_path
):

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

            base_keys = set(
                base_file.keys()
            )

            candidate_keys = set(
                candidate_file.keys()
            )

            common_keys = sorted(
                base_keys.intersection(
                    candidate_keys
                )
            )

            for key in common_keys:

                base_slice = base_file.get_slice(
                    key
                )

                candidate_slice = candidate_file.get_slice(
                    key
                )

                base_shape = tuple(
                    base_slice.get_shape()
                )

                candidate_shape = tuple(
                    candidate_slice.get_shape()
                )

                if base_shape != candidate_shape:

                    continue

                result = calculate_tensor_delta(
                    base_slice,
                    candidate_slice,
                    base_shape
                )

                result["shape"] = list(
                    base_shape
                )

                results[key] = result

    return results