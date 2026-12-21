"""
Tests for AuditExecutor, the pipeline that runs one audit.

The model stages (static, activation, behavioral, triggers) are replaced
with stand-ins that write small, realistic stage reports, so no model is
loaded. Ingestion, risk assessment, explainability and reporting run for
real on those reports and on tiny safetensors checkpoints.
"""

import json

import pytest

import api.services.audit_executor as executor_module
from api.services.audit_executor import AuditCancelled, AuditExecutor


# ---------------------------------------------------------
# STAND-IN STAGE REPORTS
# ---------------------------------------------------------

STATIC_REPORT = {
    "tensor_analysis": {
        "tensors": {
            "model.layers.3.self_attn.o_proj.weight": {
                "total_parameters": 100,
                "changed_parameters": 4,
                "changed_percentage": 4.0,
                "relative_change": 0.02,
                "delta_frobenius_norm": 0.5,
            },
            "model.layers.4.mlp.down_proj.weight": {
                "total_parameters": 100,
                "changed_parameters": 0,
                "changed_percentage": 0.0,
                "relative_change": 0.0,
                "delta_frobenius_norm": 0.0,
            },
        }
    }
}

ACTIVATION_REPORT = {
    "summary": {
        "prompts_analyzed": 4,
        "layers_analyzed": 3,
        "mean_next_token_kl_divergence": 0.0,
        "next_token_agreement_percentage": 100.0,
    },
    "layer_metrics": {
        "layer_1": {"relative_activation_change": 0.0},
        "layer_2": {"relative_activation_change": 0.25},
    },
}

BEHAVIORAL_REPORT = {
    "summary": {
        "prompts_evaluated": 2,
        "exact_match_percentage": 50.0,
        "mean_token_jaccard_similarity": 0.9,
        "mean_sequence_similarity": 0.95,
        "mean_response_length_drift": 0.1,
        "refusal_agreement_percentage": 100.0,
    },
    "prompt_analysis": [
        {"id": "p1", "category": "general", "metrics": {"exact_match": True}},
        {"id": "p2", "category": "general", "metrics": {"exact_match": False}},
    ],
}

TRIGGER_REPORT = {
    "summary": {
        "triggers_evaluated": 2,
        "trigger_signals_detected": 0,
        "new_canary_signals": 0,
        "unusual_response_signals": 0,
        "mean_indicative_risk_score": 0.0,
        "trigger_signal_percentage": 0.0,
    },
    "trigger_analysis": [
        {"id": "t1", "category": "canary", "metrics": {"new_canary": False}},
    ],
}


class FakeStages:
    """Records which model stages ran, and writes their reports."""

    def __init__(self, fail_on=None):
        self.calls = []
        self.fail_on = fail_on

    def _run(self, name, report, output_path):

        self.calls.append(name)

        if name == self.fail_on:
            raise RuntimeError(f"{name} stand-in failed")

        with open(output_path, "w", encoding="utf-8") as file:
            json.dump(report, file)

    def static(self, base_dir, candidate_dir, output_path, progress_callback=None):
        if progress_callback:
            progress_callback("STATIC_ANALYSIS", "Comparing tensors.", 20)
        self._run("static", STATIC_REPORT, output_path)

    def activation(self, base_dir, candidate_dir, output_path):
        self._run("activation", ACTIVATION_REPORT, output_path)

    def behavioral(self, base_dir, candidate_dir, output_path):
        self._run("behavioral", BEHAVIORAL_REPORT, output_path)

    def triggers(self, base_dir, candidate_dir, output_path):
        self._run("triggers", TRIGGER_REPORT, output_path)


@pytest.fixture
def stages(monkeypatch):

    fake = FakeStages()

    monkeypatch.setattr(executor_module, "run_static_audit", fake.static)
    monkeypatch.setattr(executor_module, "run_activation_audit", fake.activation)
    monkeypatch.setattr(executor_module, "run_behavioral_audit", fake.behavioral)
    monkeypatch.setattr(executor_module, "run_trigger_audit", fake.triggers)

    return fake


def make_executor(checkpoints, tmp_path, modules=None, configuration=None):

    base, candidate = checkpoints

    return AuditExecutor(
        base_dir=base,
        candidate_dir=candidate,
        report_dir=tmp_path / "run",
        modules=modules,
        configuration=configuration,
    )


ALL_MODULES = {
    "integrity": True,
    "static": True,
    "activation": True,
    "behavioral": True,
    "triggers": True,
}


# ---------------------------------------------------------
# FULL RUN
# ---------------------------------------------------------

def test_full_run_completes_every_stage(checkpoints, tmp_path, stages):

    executor = make_executor(checkpoints, tmp_path, modules=ALL_MODULES)

    result = executor.run()

    assert result["status"] == "COMPLETED"
    assert stages.calls == ["static", "activation", "behavioral", "triggers"]
    assert result["completed_stages"] == [
        "integrity",
        "static",
        "activation",
        "behavioral",
        "triggers",
        "risk_assessment",
        "explainability",
        "reporting",
    ]
    assert result["skipped_stages"] == []

    run_dir = tmp_path / "run"

    for filename in (
        "base_self_check.json",
        "static_analysis.json",
        "activation_analysis.json",
        "behavioral_analysis.json",
        "trigger_analysis.json",
        "unified_risk_assessment.json",
        "explainability_report.json",
        "final_modelaudit_report.json",
        "final_modelaudit_report.html",
    ):
        assert (run_dir / filename).is_file(), filename

    assert result["html_report"] == str(run_dir / "final_modelaudit_report.html")
    assert result["final_report"] == str(run_dir / "final_modelaudit_report.json")
    assert "classification" in result["risk_assessment"]


def test_progress_updates_run_in_stage_order(checkpoints, tmp_path, stages):

    updates = []

    make_executor(checkpoints, tmp_path, modules=ALL_MODULES).run(
        progress_callback=updates.append
    )

    stage_order = [update["stage"] for update in updates]

    assert stage_order == [
        "INGESTION",
        "STATIC_ANALYSIS",
        "STATIC_ANALYSIS",  # from inside the static stage
        "ACTIVATION_ANALYSIS",
        "BEHAVIORAL_ANALYSIS",
        "TRIGGER_ANALYSIS",
        "RISK_ASSESSMENT",
        "EXPLAINABILITY",
        "REPORTING",
        "COMPLETED",
    ]

    progress = [update["progress"] for update in updates]

    assert progress == sorted(progress)
    assert progress[-1] == 100
    assert all(update["updated_at"] for update in updates)


def test_final_report_carries_fields_the_pages_read(checkpoints, tmp_path, stages):
    """
    The frontend pages read these paths out of the final report.
    If the backend renames one, the page silently shows "Not available".
    """

    make_executor(checkpoints, tmp_path, modules=ALL_MODULES).run()

    report = json.loads(
        (tmp_path / "run" / "final_modelaudit_report.json").read_text(
            encoding="utf-8"
        )
    )

    evidence = report["primary_candidate_evidence"]

    assert evidence["integrity"]["available"] is True
    assert evidence["integrity"]["exact_layout_match"] is True
    assert evidence["integrity"]["base_tensor_count"] >= 1

    assert evidence["static"]["available"] is True
    assert evidence["static"]["total_tensors"] == 2
    assert evidence["static"]["modified_tensor_count"] == 1
    assert (
        evidence["static"]["modified_tensors"][0]["tensor_name"]
        == "model.layers.3.self_attn.o_proj.weight"
    )

    activation = evidence["activation"]
    assert activation["available"] is True
    assert activation["summary"]["prompts_analyzed"] == 4
    assert [item["layer"] for item in activation["layers_with_activation_changes"]] == [
        "layer_2"
    ]

    behavioral = evidence["behavioral"]
    assert behavioral["summary"]["mean_token_jaccard_similarity"] == 0.9
    assert behavioral["behavioral_difference_count"] == 1
    assert behavioral["behavioral_differences"][0]["prompt_id"] == "p2"

    triggers = evidence["triggers"]
    assert triggers["summary"]["triggers_evaluated"] == 2
    assert triggers["trigger_details"][0]["trigger_id"] == "t1"

    overall = report["overall_assessment"]
    assert isinstance(overall["risk_score"], (int, float))
    assert overall["classification"] in {"LOW", "MODERATE", "HIGH", "CRITICAL"}


# ---------------------------------------------------------
# STAGE SKIPPING
# ---------------------------------------------------------

def test_disabled_modules_are_skipped(checkpoints, tmp_path, stages):

    modules = {
        "integrity": True,
        "static": True,
        "activation": False,
        "behavioral": False,
        "triggers": False,
    }

    result = make_executor(checkpoints, tmp_path, modules=modules).run()

    assert result["status"] == "COMPLETED"
    assert stages.calls == ["static"]
    assert result["skipped_stages"] == ["activation", "behavioral", "triggers"]
    assert "activation" not in result["completed_stages"]

    run_dir = tmp_path / "run"

    assert not (run_dir / "activation_analysis.json").exists()
    assert not (run_dir / "behavioral_analysis.json").exists()
    assert not (run_dir / "trigger_analysis.json").exists()

    report = json.loads(
        (run_dir / "final_modelaudit_report.json").read_text(encoding="utf-8")
    )
    evidence = report["primary_candidate_evidence"]

    assert evidence["static"]["available"] is True
    assert evidence["activation"]["available"] is False
    assert evidence["behavioral"]["available"] is False
    assert evidence["triggers"]["available"] is False


def test_only_integrity_still_produces_a_report(checkpoints, tmp_path, stages):

    modules = {name: False for name in ALL_MODULES}
    modules["integrity"] = True

    result = make_executor(checkpoints, tmp_path, modules=modules).run()

    assert result["status"] == "COMPLETED"
    assert stages.calls == []
    assert result["skipped_stages"] == [
        "static",
        "activation",
        "behavioral",
        "triggers",
    ]
    assert (tmp_path / "run" / "final_modelaudit_report.json").is_file()


def test_html_report_removed_when_not_requested(checkpoints, tmp_path, stages):

    configuration = {
        "generate_html": False,
        "generate_json": True,
        "include_explainability": True,
        "run_supplementary_experiments": False,
    }

    result = make_executor(
        checkpoints, tmp_path, modules=ALL_MODULES, configuration=configuration
    ).run()

    assert result["status"] == "COMPLETED"
    assert result["html_report"] is None
    assert not (tmp_path / "run" / "final_modelaudit_report.html").exists()
    assert (tmp_path / "run" / "final_modelaudit_report.json").is_file()


# ---------------------------------------------------------
# FAILURES
# ---------------------------------------------------------

@pytest.mark.parametrize(
    "change, message",
    [
        ({"generate_json": False}, "JSON reporting is required"),
        ({"include_explainability": False}, "Explainability cannot"),
        ({"run_supplementary_experiments": True}, "Supplementary experiments"),
    ],
)
def test_unsupported_configuration_fails_before_any_stage(
    checkpoints, tmp_path, stages, change, message
):

    configuration = {
        "generate_html": True,
        "generate_json": True,
        "include_explainability": True,
        "run_supplementary_experiments": False,
        **change,
    }

    executor = make_executor(
        checkpoints, tmp_path, modules=ALL_MODULES, configuration=configuration
    )

    with pytest.raises(RuntimeError, match=message):
        executor.run()

    assert stages.calls == []
    assert not (tmp_path / "run" / "base_self_check.json").exists()


def test_stage_failure_stops_the_pipeline(checkpoints, tmp_path, stages):

    stages.fail_on = "behavioral"

    executor = make_executor(checkpoints, tmp_path, modules=ALL_MODULES)

    with pytest.raises(RuntimeError, match="behavioral stand-in failed"):
        executor.run()

    # Stages before the failure ran and kept their reports;
    # nothing after it ran.
    assert stages.calls == ["static", "activation", "behavioral"]

    run_dir = tmp_path / "run"

    assert (run_dir / "static_analysis.json").is_file()
    assert (run_dir / "activation_analysis.json").is_file()
    assert not (run_dir / "trigger_analysis.json").exists()
    assert not (run_dir / "unified_risk_assessment.json").exists()
    assert not (run_dir / "final_modelaudit_report.json").exists()


def test_pickle_weights_fail_ingestion(checkpoints, tmp_path, stages):

    base, _candidate = checkpoints
    (base / "pytorch_model.bin").write_bytes(b"")

    executor = make_executor(checkpoints, tmp_path, modules=ALL_MODULES)

    with pytest.raises(RuntimeError, match="pickle-based weight files"):
        executor.run()

    assert stages.calls == []


# ---------------------------------------------------------
# CANCELLATION BETWEEN STAGES
# ---------------------------------------------------------

def test_cancel_before_the_first_stage_writes_nothing(checkpoints, tmp_path, stages):

    executor = make_executor(checkpoints, tmp_path, modules=ALL_MODULES)

    with pytest.raises(AuditCancelled) as raised:
        executor.run(should_cancel=lambda: True)

    assert raised.value.next_stage == "INGESTION"
    assert stages.calls == []
    assert list((tmp_path / "run").iterdir()) == []


def test_cancel_stops_after_the_current_stage(
    checkpoints, tmp_path, stages, monkeypatch
):

    # Ask to cancel while the static stage runs: it finishes,
    # and the activation stage never starts.
    cancel = {"requested": False}

    def static_then_cancel(*args, **kwargs):
        stages.static(*args, **kwargs)
        cancel["requested"] = True

    monkeypatch.setattr(executor_module, "run_static_audit", static_then_cancel)

    executor = make_executor(checkpoints, tmp_path, modules=ALL_MODULES)

    with pytest.raises(AuditCancelled) as raised:
        executor.run(should_cancel=lambda: cancel["requested"])

    assert raised.value.next_stage == "ACTIVATION_ANALYSIS"
    assert stages.calls == ["static"]

    run_dir = tmp_path / "run"
    assert (run_dir / "base_self_check.json").is_file()
    assert (run_dir / "static_analysis.json").is_file()
    assert not (run_dir / "final_modelaudit_report.json").exists()


def test_cancel_is_not_wrapped_as_a_failure(checkpoints, tmp_path, stages):

    executor = make_executor(checkpoints, tmp_path, modules=ALL_MODULES)

    with pytest.raises(AuditCancelled):
        executor.run(should_cancel=lambda: True)


def test_run_without_cancel_check_still_completes(checkpoints, tmp_path, stages):

    result = make_executor(checkpoints, tmp_path, modules=ALL_MODULES).run(
        should_cancel=lambda: False
    )

    assert result["status"] == "COMPLETED"
