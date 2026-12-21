import numpy as np
import pytest

# calculate_tensor_delta runs on torch tensors; skip without torch.
pytest.importorskip("torch")

from modelaudit.static.delta import (
    calculate_tensor_delta
)


def test_identical_weights():

    base = np.array([
        [1.0, 2.0],
        [3.0, 4.0]
    ])

    candidate = base.copy()

    result = calculate_tensor_delta(
        base,
        candidate,
        base.shape
    )

    assert result["changed_parameters"] == 0

    assert result["relative_change"] == 0


def test_changed_weights():

    base = np.array([
        [1.0, 2.0],
        [3.0, 4.0]
    ])

    candidate = np.array([
        [2.0, 2.0],
        [3.0, 4.0]
    ])

    result = calculate_tensor_delta(
        base,
        candidate,
        base.shape
    )

    assert result["changed_parameters"] == 1

    assert result["changed_percentage"] == 25.0

    assert result["delta_frobenius_norm"] == 1.0


def test_relative_change():

    base = np.array([
        [3.0, 4.0]
    ])

    candidate = np.array([
        [4.0, 4.0]
    ])

    result = calculate_tensor_delta(
        base,
        candidate,
        base.shape
    )

    expected = 1.0 / 5.0

    assert np.isclose(
        result["relative_change"],
        expected
    )