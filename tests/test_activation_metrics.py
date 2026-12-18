import numpy as np
import pytest

from modelaudit.activation.metrics import (
    cosine_similarity,
    linear_cka,
    relative_activation_change,
    kl_divergence,
    top1_agreement
)


def test_identical_cosine_similarity():

    base = np.array([
        [1, 2, 3],
        [4, 5, 6],
        [7, 8, 9]
    ], dtype=np.float32)

    result = cosine_similarity(base, base.copy())

    assert result == pytest.approx(1.0)


def test_identical_linear_cka():

    base = np.random.default_rng(42).normal(
        size=(10, 8)
    )

    result = linear_cka(base, base.copy())

    assert result == pytest.approx(1.0)


def test_identical_relative_change():

    base = np.random.default_rng(42).normal(
        size=(10, 8)
    )

    result = relative_activation_change(
        base,
        base.copy()
    )

    assert result == pytest.approx(0.0)


def test_identical_kl_divergence():

    logits = np.array(
        [1.0, 2.0, 3.0, 4.0]
    )

    result = kl_divergence(
        logits,
        logits.copy()
    )

    assert result == pytest.approx(0.0, abs=1e-10)


def test_top1_agreement():

    base = np.array([1.0, 2.0, 5.0, 3.0])

    candidate = np.array([1.0, 2.0, 4.0, 3.0])

    assert top1_agreement(base, candidate) is True


def test_detects_different_activations():

    base = np.array([
        [1, 2, 3],
        [4, 5, 6],
        [7, 8, 9]
    ], dtype=np.float32)

    candidate = base.copy()

    candidate[1, 1] += 5

    result = relative_activation_change(
        base,
        candidate
    )

    assert result > 0


def test_rejects_shape_mismatch():

    base = np.ones((5, 8))

    candidate = np.ones((5, 7))

    with pytest.raises(ValueError):

        cosine_similarity(base, candidate)


def test_rejects_non_finite_activations():

    base = np.ones((5, 8))

    candidate = np.ones((5, 8))

    candidate[0, 0] = np.nan

    with pytest.raises(ValueError):

        cosine_similarity(base, candidate)