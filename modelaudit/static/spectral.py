import numpy as np


def randomized_svd(
    matrix,
    rank=64,
    oversampling=10,
    iterations=2
):
    """
    Approximate leading singular values using
    randomized range finding.
    """

    matrix = np.asarray(
        matrix,
        dtype=np.float32
    )

    rows, cols = matrix.shape

    target_rank = min(
        rank + oversampling,
        rows,
        cols
    )

    rng = np.random.default_rng(42)

    random_matrix = rng.standard_normal(
        (cols, target_rank)
    ).astype(np.float32)

    sample = matrix @ random_matrix

    for _ in range(iterations):

        sample = matrix @ (
            matrix.T @ sample
        )

    q, _ = np.linalg.qr(
        sample,
        mode="reduced"
    )

    compressed = q.T @ matrix

    singular_values = np.linalg.svd(
        compressed,
        compute_uv=False
    )

    return singular_values


def estimate_effective_rank(
    matrix,
    rank=64
):
    """
    Estimate effective rank from singular values.

    Uses normalized spectral energy.
    """

    singular_values = randomized_svd(
        matrix,
        rank=rank
    )

    energies = singular_values ** 2

    total_energy = np.sum(energies)

    if total_energy == 0:

        return {
            "effective_rank": 0.0,
            "energy_captured": 0.0,
            "singular_values": []
        }

    probabilities = energies / total_energy

    entropy = -np.sum(
        probabilities * np.log(
            probabilities + 1e-12
        )
    )

    effective_rank = np.exp(entropy)

    energy_captured = (
        total_energy /
        (np.linalg.norm(matrix, ord="fro") ** 2 + 1e-12)
    )

    return {

        "effective_rank": float(
            effective_rank
        ),

        "energy_captured": float(
            energy_captured
        ),

        "singular_values": singular_values.tolist()

    }