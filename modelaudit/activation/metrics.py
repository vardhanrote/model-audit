import numpy as np


EPSILON = 1e-12


def validate_activations(base, candidate):
    """
    Validate two activation matrices.

    Expected shape:
        (sequence_length, hidden_dimension)
    """

    base = np.asarray(base, dtype=np.float64)
    candidate = np.asarray(candidate, dtype=np.float64)

    if base.shape != candidate.shape:
        raise ValueError(
            f"Activation shape mismatch: "
            f"{base.shape} vs {candidate.shape}"
        )

    if base.ndim != 2:
        raise ValueError("Activations must be two-dimensional.")

    if not np.isfinite(base).all():
        raise ValueError("Base activations contain NaN or infinity.")

    if not np.isfinite(candidate).all():
        raise ValueError("Candidate activations contain NaN or infinity.")

    return base, candidate


def cosine_similarity(base, candidate):
    """
    Calculate average token-wise cosine similarity.
    """

    base, candidate = validate_activations(base, candidate)

    numerator = np.sum(base * candidate, axis=1)

    base_norm = np.linalg.norm(base, axis=1)
    candidate_norm = np.linalg.norm(candidate, axis=1)

    denominator = base_norm * candidate_norm

    similarities = np.zeros_like(numerator)

    valid = denominator > EPSILON

    similarities[valid] = (
        numerator[valid] / denominator[valid]
    )

    # Two zero vectors are considered identical.
    both_zero = (
        (base_norm <= EPSILON)
        & (candidate_norm <= EPSILON)
    )

    similarities[both_zero] = 1.0

    return float(np.mean(similarities))


def linear_cka(base, candidate):
    """
    Calculate linear Centered Kernel Alignment.

    Uses token-level Gram matrices to avoid constructing
    large hidden-dimension covariance matrices.
    """

    base, candidate = validate_activations(base, candidate)

    if base.shape[0] < 2:
        return 0.0

    # Center each activation matrix across tokens.
    base = base - np.mean(base, axis=0, keepdims=True)

    candidate = (
        candidate
        - np.mean(candidate, axis=0, keepdims=True)
    )

    # Linear Gram matrices.
    base_gram = base @ base.T
    candidate_gram = candidate @ candidate.T

    # Center the Gram matrices.
    n = base_gram.shape[0]

    center = np.eye(n) - np.ones((n, n)) / n

    base_gram = center @ base_gram @ center
    candidate_gram = center @ candidate_gram @ center

    numerator = np.sum(base_gram * candidate_gram)

    denominator = (
        np.linalg.norm(base_gram)
        * np.linalg.norm(candidate_gram)
    )

    if denominator <= EPSILON:
        return 0.0

    return float(numerator / denominator)


def relative_activation_change(base, candidate):
    """
    Calculate relative Frobenius change in activations.
    """

    base, candidate = validate_activations(base, candidate)

    base_norm = np.linalg.norm(base)
    delta_norm = np.linalg.norm(candidate - base)

    if base_norm <= EPSILON:
        return float(delta_norm)

    return float(delta_norm / base_norm)


def kl_divergence(base_logits, candidate_logits):
    """
    Calculate KL(base || candidate) for next-token distributions.

    Uses stable log-softmax calculations.
    """

    base_logits = np.asarray(base_logits, dtype=np.float64)
    candidate_logits = np.asarray(candidate_logits, dtype=np.float64)

    if base_logits.shape != candidate_logits.shape:
        raise ValueError("Logit dimensions do not match.")

    if not np.isfinite(base_logits).all():
        raise ValueError("Base logits contain NaN or infinity.")

    if not np.isfinite(candidate_logits).all():
        raise ValueError("Candidate logits contain NaN or infinity.")

    def log_softmax(values):
        maximum = np.max(values)

        shifted = values - maximum

        return shifted - np.log(np.sum(np.exp(shifted)))

    base_log_probs = log_softmax(base_logits)
    candidate_log_probs = log_softmax(candidate_logits)

    base_probs = np.exp(base_log_probs)

    result = np.sum(
        base_probs * (
            base_log_probs - candidate_log_probs
        )
    )

    return float(max(result, 0.0))


def top1_agreement(base_logits, candidate_logits):
    """
    Check whether both models predict the same next token.
    """

    base_logits = np.asarray(base_logits)
    candidate_logits = np.asarray(candidate_logits)

    return bool(
        np.argmax(base_logits)
        == np.argmax(candidate_logits)
    )