import numpy as np
import torch

from safetensors import safe_open


CHUNK_ROWS = 256


def robust_mad_scores(values):

    values = np.asarray(
        values,
        dtype=np.float64
    )

    median = np.median(values)

    mad = np.median(
        np.abs(values - median)
    )

    if mad < 1e-12:

        scores = np.zeros_like(values)

        scores[values > median] = np.inf

        return scores

    return (
        0.6745 * (values - median) / mad
    )


def detect_embedding_outliers(
    base_path,
    candidate_path,
    threshold=3.5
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

            common = set(
                base_file.keys()
            ).intersection(
                candidate_file.keys()
            )

            embedding_keys = [

                key for key in common

                if any(
                    name in key.lower()

                    for name in [
                        "embed_tokens",
                        "word_embeddings",
                        "wte"
                    ]
                )

            ]

            for key in sorted(embedding_keys):

                base_slice = base_file.get_slice(key)

                candidate_slice = candidate_file.get_slice(key)

                shape = tuple(
                    base_slice.get_shape()
                )

                if shape != tuple(
                    candidate_slice.get_shape()
                ):
                    continue

                row_deltas = []

                for start in range(
                    0,
                    shape[0],
                    CHUNK_ROWS
                ):

                    end = min(
                        start + CHUNK_ROWS,
                        shape[0]
                    )

                    base = base_slice[start:end].float()

                    candidate = candidate_slice[start:end].float()

                    delta = candidate - base

                    norms = torch.linalg.vector_norm(
                        delta,
                        dim=1
                    )

                    row_deltas.extend(
                        norms.tolist()
                    )

                row_deltas = np.asarray(
                    row_deltas,
                    dtype=np.float64
                )

                scores = robust_mad_scores(
                    row_deltas
                )

                indices = np.where(
                    scores > threshold
                )[0]

                results[key] = {

                    "total_tokens": len(row_deltas),

                    "outlier_count": len(indices),

                    "outliers": [

                        {
                            "token_id": int(index),

                            "delta_norm": float(
                                row_deltas[index]
                            ),

                            "mad_score": float(
                                scores[index]
                            )

                        }

                        for index in indices

                    ]

                }

    return results