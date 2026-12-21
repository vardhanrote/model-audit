"""
Shared test setup.

The audit pipeline's model stages (static, activation, behavioral,
triggers) import torch and transformers. Most tests never run those
stages: they replace them with small stand-ins. When torch is not
installed, the stage modules are registered here as placeholders so
the API, service and executor tests still import and run. Tests that
need the real stages call pytest.importorskip("torch") and are skipped.

When torch is installed, nothing here changes and the real modules load.
"""

import importlib.util
import os
import sys
import types


# Tests never write to the real log file.
os.environ["MODELAUDIT_LOG_FILE"] = "off"


HEAVY_STAGE_MODULES = {
    "modelaudit.static.static_audit": "run_static_audit",
    "modelaudit.activation.audit": "run_activation_audit",
    "modelaudit.behavioral.audit": "run_behavioral_audit",
    "modelaudit.triggers.audit": "run_trigger_audit",
}

TORCH_AVAILABLE = importlib.util.find_spec("torch") is not None


def _placeholder(name):

    def run(*args, **kwargs):
        raise RuntimeError(
            f"{name} needs torch, which is not installed. "
            "Replace it with a stand-in in the test."
        )

    run.__name__ = name
    return run


if not TORCH_AVAILABLE:

    for module_name, function_name in HEAVY_STAGE_MODULES.items():

        if module_name in sys.modules:
            continue

        module = types.ModuleType(module_name)
        setattr(module, function_name, _placeholder(function_name))
        module.__file__ = "<placeholder: torch not installed>"
        sys.modules[module_name] = module


# ---------------------------------------------------------
# SHARED FIXTURES
# ---------------------------------------------------------

import shutil
from pathlib import Path

import pytest


FIXTURES_DIR = Path(__file__).parent / "fixtures" / "delta_validation"


@pytest.fixture(autouse=True)
def default_settings(monkeypatch):
    """
    Every test starts from the local defaults (no password, docs on),
    whatever is set in the shell that runs pytest.
    """

    for name in (
        "MODELAUDIT_PASSWORD",
        "MODELAUDIT_ENV",
        "MODELAUDIT_ENABLE_DOCS",
        "MODELAUDIT_MODELS_DIR",
        "MODELAUDIT_SESSION_HOURS",
    ):
        monkeypatch.delenv(name, raising=False)

    from api.auth import login_throttle

    login_throttle.reset()

    yield

    login_throttle.reset()


@pytest.fixture
def checkpoints(tmp_path):
    """
    Two tiny safetensors checkpoint folders, base and candidate,
    copied from tests/fixtures. Each holds exactly one weights file,
    which is what the audit service accepts.
    """

    base = tmp_path / "base"
    candidate = tmp_path / "candidate"

    base.mkdir()
    candidate.mkdir()

    shutil.copy(FIXTURES_DIR / "base.safetensors", base / "model.safetensors")
    shutil.copy(
        FIXTURES_DIR / "candidate.safetensors",
        candidate / "model.safetensors",
    )

    return base, candidate
