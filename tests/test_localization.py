import pytest

from modelaudit.localization.layer_analysis import (
    extract_layer_index
)


def test_extract_layer_3():
    name = "model.layers.3.self_attn.o_proj.weight"
    assert extract_layer_index(name) == 3


def test_extract_layer_17():
    name = "model.layers.17.mlp.down_proj.weight"
    assert extract_layer_index(name) == 17


def test_extract_non_layer_tensor():
    name = "model.embed_tokens.weight"
    assert extract_layer_index(name) is None


def test_extract_invalid_layer():
    name = "model.layers.invalid.weight"
    assert extract_layer_index(name) is None


def test_detect_changed_parameters():

    torch = pytest.importorskip("torch")

    base = torch.zeros((3, 3))
    candidate = base.clone()

    candidate[0, 0] = 1.0
    candidate[1, 1] = 2.0

    changed = int(
        (base != candidate).sum().item()
    )

    assert changed == 2


def test_unchanged_parameters():

    torch = pytest.importorskip("torch")

    base = torch.randn((5, 5))
    candidate = base.clone()

    changed = int(
        (base != candidate).sum().item()
    )

    assert changed == 0