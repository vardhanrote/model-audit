"""
Tests for AuditService: request validation, the QUEUED -> RUNNING ->
COMPLETED / FAILED status flow, progress updates, the one-audit-at-a-time
rule, and recovery of failed audits.

AuditExecutor is replaced with a stand-in, and the worker thread pool
with a queue the test runs by hand, so every step is deterministic.
"""

import json
import uuid

import pytest

import api.services.audit_service as service_module
from api.services.audit_service import AuditService


# ---------------------------------------------------------
# STAND-INS
# ---------------------------------------------------------

class ManualExecutor:
    """Holds submitted jobs until the test runs them."""

    def __init__(self):
        self.jobs = []

    def submit(self, function, *args):
        self.jobs.append((function, args))

    def run_next(self):
        function, args = self.jobs.pop(0)
        function(*args)


class FakeAuditExecutor:
    """
    Replaces AuditExecutor. Behaviour for the next run is set on the
    class: an exception to raise, and progress updates to send.
    """

    error = None
    updates = ()
    instances = []

    def __init__(self, base_dir, candidate_dir, report_dir, modules, configuration):
        self.modules = modules
        self.configuration = configuration
        self.report_dir = report_dir
        FakeAuditExecutor.instances.append(self)

    def run(self, progress_callback=None, should_cancel=None):

        for update in FakeAuditExecutor.updates:
            progress_callback(update)

        if FakeAuditExecutor.error:
            raise FakeAuditExecutor.error

        skipped = [
            name
            for name in ("static", "activation", "behavioral", "triggers")
            if not self.modules.get(name)
        ]

        return {
            "status": "COMPLETED",
            "completed_stages": ["integrity", "risk_assessment"],
            "skipped_stages": skipped,
        }


@pytest.fixture
def service(tmp_path, monkeypatch):

    runs_dir = tmp_path / "audit_runs"
    runs_dir.mkdir()

    monkeypatch.setattr(service_module, "AUDIT_RUNS_DIR", runs_dir)
    monkeypatch.setattr(service_module, "AuditExecutor", FakeAuditExecutor)

    # The checkpoints fixture creates its folders in tmp_path, so that
    # is the models directory these tests may read from.
    monkeypatch.setenv("MODELAUDIT_MODELS_DIR", str(tmp_path))

    FakeAuditExecutor.error = None
    FakeAuditExecutor.updates = ()
    FakeAuditExecutor.instances = []

    instance = AuditService()
    instance.executor.shutdown(wait=False)
    instance.executor = ManualExecutor()

    return instance


def submit(service, checkpoints, **kwargs):

    base, candidate = checkpoints

    return service.submit_audit(str(base), str(candidate), **kwargs)


# ---------------------------------------------------------
# REQUEST VALIDATION
# ---------------------------------------------------------

def test_valid_request_is_normalized(service, checkpoints):

    base, candidate = checkpoints

    validated = service.validate_audit_request(
        str(base),
        str(candidate),
        modules={"static": True, "activation": False},
        configuration={"generate_html": False},
    )

    assert validated["base"]["path"] == str(base.resolve())
    assert validated["base"]["safetensors_files"] == ["model.safetensors"]

    # Unlisted modules are off; integrity is always on.
    assert validated["modules"] == {
        "integrity": True,
        "static": True,
        "activation": False,
        "behavioral": False,
        "triggers": False,
    }
    assert validated["configuration"] == {
        "generate_html": False,
        "generate_json": True,
        "include_explainability": True,
        "run_supplementary_experiments": False,
    }


def test_integrity_cannot_be_switched_off(service, checkpoints):

    base, candidate = checkpoints

    validated = service.validate_audit_request(
        str(base), str(candidate), modules={"integrity": False, "static": True}
    )

    assert validated["modules"]["integrity"] is True


def test_default_request_runs_every_module(service, checkpoints):

    base, candidate = checkpoints

    validated = service.validate_audit_request(str(base), str(candidate))

    assert all(validated["modules"].values())


def test_missing_path_is_rejected(service, checkpoints):

    _base, candidate = checkpoints

    with pytest.raises(ValueError, match="Base checkpoint path is required"):
        service.validate_audit_request("", str(candidate))


def test_nonexistent_directory_is_rejected(service, checkpoints, tmp_path):

    _base, candidate = checkpoints

    with pytest.raises(ValueError, match="does not exist"):
        service.validate_audit_request(str(tmp_path / "nope"), str(candidate))


def test_file_instead_of_directory_is_rejected(service, checkpoints):

    base, candidate = checkpoints

    with pytest.raises(ValueError, match="must be a directory"):
        service.validate_audit_request(
            str(base / "model.safetensors"), str(candidate)
        )


def test_pickle_weights_are_rejected(service, checkpoints):

    base, candidate = checkpoints
    (candidate / "pytorch_model.bin").write_bytes(b"")

    with pytest.raises(ValueError, match="Candidate checkpoint contains pickle"):
        service.validate_audit_request(str(base), str(candidate))


def test_folder_without_safetensors_is_rejected(service, checkpoints, tmp_path):

    _base, candidate = checkpoints
    empty = tmp_path / "empty"
    empty.mkdir()

    with pytest.raises(ValueError, match="no safetensors weights"):
        service.validate_audit_request(str(empty), str(candidate))


def test_sharded_checkpoint_is_rejected(service, checkpoints):

    base, candidate = checkpoints
    (base / "model-00002.safetensors").write_bytes(
        (base / "model.safetensors").read_bytes()
    )

    with pytest.raises(ValueError, match="2 safetensors files"):
        service.validate_audit_request(str(base), str(candidate))


def test_same_folder_for_both_is_rejected(service, checkpoints):

    base, _candidate = checkpoints

    with pytest.raises(ValueError, match="different directories"):
        service.validate_audit_request(str(base), str(base))


def test_unknown_module_is_rejected(service, checkpoints):

    base, candidate = checkpoints

    with pytest.raises(ValueError, match="Unknown analysis modules"):
        service.validate_audit_request(
            str(base), str(candidate), modules={"static": True, "magic": True}
        )


@pytest.mark.parametrize(
    "configuration, message",
    [
        ({"generate_json": False}, "JSON reporting is required"),
        ({"include_explainability": False}, "Explainability cannot"),
        ({"run_supplementary_experiments": True}, "Supplementary experiments"),
    ],
)
def test_unsupported_configuration_is_rejected(
    service, checkpoints, configuration, message
):

    base, candidate = checkpoints

    with pytest.raises(ValueError, match=message):
        service.validate_audit_request(
            str(base), str(candidate), configuration=configuration
        )


# ---------------------------------------------------------
# STATUS TRANSITIONS
# ---------------------------------------------------------

def test_submitted_audit_starts_queued(service, checkpoints):

    metadata = submit(service, checkpoints, audit_name="Queued audit")

    audit_id = metadata["audit_id"]

    assert service.is_valid_audit_id(audit_id)
    assert service.active_audit_id == audit_id

    stored = service.get_audit(audit_id)

    assert stored["status"] == "QUEUED"
    assert stored["audit_name"] == "Queued audit"
    assert stored["progress"] == 0
    assert stored["started_at"] is None
    assert len(service.executor.jobs) == 1


def test_successful_audit_goes_queued_running_completed(
    service, checkpoints, monkeypatch
):

    statuses = []
    write = service.write_metadata

    def recording_write(audit_id, metadata):
        statuses.append(metadata["status"])
        write(audit_id, metadata)

    monkeypatch.setattr(service, "write_metadata", recording_write)

    metadata = submit(
        service, checkpoints, modules={"static": True, "triggers": False}
    )

    service.executor.run_next()

    stored = service.get_audit(metadata["audit_id"])

    assert statuses[0] == "QUEUED"
    assert statuses[1] == "RUNNING"
    assert statuses[-1] == "COMPLETED"

    assert stored["status"] == "COMPLETED"
    assert stored["stage"] == "COMPLETED"
    assert stored["progress"] == 100
    assert stored["error"] is None
    assert stored["started_at"] is not None
    assert stored["completed_at"] is not None
    assert stored["completed_stages"] == ["integrity", "risk_assessment"]
    assert stored["skipped_stages"] == ["activation", "behavioral", "triggers"]
    assert stored["result"]["status"] == "COMPLETED"

    # The slot is free for the next audit.
    assert service.active_audit_id is None


def test_executor_gets_the_validated_settings(service, checkpoints):

    metadata = submit(
        service,
        checkpoints,
        modules={"static": True},
        configuration={"generate_html": False},
    )

    service.executor.run_next()

    executor = FakeAuditExecutor.instances[0]

    assert executor.modules["static"] is True
    assert executor.modules["activation"] is False
    assert executor.configuration["generate_html"] is False
    assert str(executor.report_dir).endswith(metadata["audit_id"])


def test_failed_audit_records_the_error(service, checkpoints):

    FakeAuditExecutor.error = RuntimeError("ModelAudit execution failed: boom")

    metadata = submit(service, checkpoints)

    service.executor.run_next()

    stored = service.get_audit(metadata["audit_id"])

    assert stored["status"] == "FAILED"
    assert stored["stage"] == "FAILED"
    assert "boom" in stored["error"]
    assert stored["failed_at"] is not None
    assert service.active_audit_id is None


def test_progress_updates_are_saved_while_running(
    service, checkpoints, monkeypatch
):

    FakeAuditExecutor.updates = (
        {"stage": "STATIC_ANALYSIS", "message": "Comparing.", "progress": 15},
    )

    seen = {}
    original = FakeAuditExecutor.run

    def run_and_capture(self, progress_callback=None, should_cancel=None):
        result = original(self, progress_callback)
        seen.update(service.get_audit(audit_id))
        return result

    monkeypatch.setattr(FakeAuditExecutor, "run", run_and_capture)

    audit_id = submit(service, checkpoints)["audit_id"]
    service.executor.run_next()

    assert seen["status"] == "RUNNING"
    assert seen["stage"] == "STATIC_ANALYSIS"
    assert seen["message"] == "Comparing."
    assert seen["progress"] == 15


def test_late_progress_does_not_change_a_finished_audit(service, checkpoints):

    audit_id = submit(service, checkpoints)["audit_id"]
    service.executor.run_next()

    service._update_progress(
        audit_id, {"stage": "TRIGGER_ANALYSIS", "progress": 70}
    )

    stored = service.get_audit(audit_id)

    assert stored["status"] == "COMPLETED"
    assert stored["stage"] == "COMPLETED"
    assert stored["progress"] == 100


def test_second_audit_is_refused_while_one_runs(service, checkpoints):

    submit(service, checkpoints)

    with pytest.raises(RuntimeError, match="Another audit is currently running"):
        submit(service, checkpoints)

    service.executor.run_next()

    # Once the first one finishes, a new audit is accepted.
    second = submit(service, checkpoints)

    assert service.active_audit_id == second["audit_id"]


def test_audit_fails_cleanly_if_it_cannot_be_queued(service, checkpoints):

    class BrokenExecutor:
        def submit(self, *args):
            raise RuntimeError("pool closed")

    service.executor = BrokenExecutor()

    with pytest.raises(RuntimeError, match="pool closed"):
        submit(service, checkpoints)

    assert service.active_audit_id is None

    [stored] = service.list_audits()

    assert stored["status"] == "FAILED"
    assert stored["error"] == "Unable to queue audit execution."


def test_missing_metadata_releases_the_slot(service, checkpoints):

    audit_id = submit(service, checkpoints)["audit_id"]
    service.metadata_path(audit_id).unlink()

    service.executor.run_next()

    assert service.active_audit_id is None
    assert FakeAuditExecutor.instances == []


# ---------------------------------------------------------
# RETRIEVAL
# ---------------------------------------------------------

def write_audit(service, status="COMPLETED", created_at="2026-01-01T00:00:00", **extra):

    audit_id = str(uuid.uuid4())

    metadata = {
        "audit_id": audit_id,
        "status": status,
        "created_at": created_at,
        "base_path": "/models/base",
        "candidate_path": "/models/candidate",
        "modules": {
            "integrity": True,
            "static": True,
            "activation": False,
            "behavioral": False,
            "triggers": False,
        },
        "configuration": {"generate_html": True},
        **extra,
    }

    service.write_metadata(audit_id, metadata)

    return audit_id


def test_list_audits_is_newest_first_and_skips_junk(service):

    older = write_audit(service, created_at="2026-01-01T00:00:00")
    newer = write_audit(service, created_at="2026-06-01T00:00:00")

    runs_dir = service_module.AUDIT_RUNS_DIR

    (runs_dir / "stray.txt").write_text("not an audit")
    (runs_dir / "empty-folder").mkdir()
    broken = runs_dir / str(uuid.uuid4())
    broken.mkdir()
    (broken / "audit_metadata.json").write_text("{not json")

    ids = [item["audit_id"] for item in service.list_audits()]

    assert ids == [newer, older]


def test_metadata_writes_leave_no_temp_files(service):

    audit_id = write_audit(service)

    for _ in range(3):
        metadata = service.read_metadata(audit_id)
        metadata["progress"] = metadata.get("progress", 0) + 1
        service.write_metadata(audit_id, metadata)

    files = sorted(
        path.name for path in service.audit_directory(audit_id).iterdir()
    )

    assert files == ["audit_metadata.json"]
    assert service.read_metadata(audit_id)["progress"] == 3


def test_results_only_after_completion(service):

    running = write_audit(service, status="RUNNING")

    with pytest.raises(RuntimeError, match="only after successful completion"):
        service.get_audit_results(running)

    completed = write_audit(service, status="COMPLETED")

    with pytest.raises(FileNotFoundError, match="Final consolidated report"):
        service.get_audit_results(completed)

    report = {"overall_assessment": {"risk_score": 1.0}}
    (service.audit_directory(completed) / "final_modelaudit_report.json").write_text(
        json.dumps(report), encoding="utf-8"
    )

    assert service.get_audit_results(completed) == report


@pytest.mark.parametrize("audit_id", ["../etc", "not-a-uuid", str(uuid.uuid4())])
def test_unknown_or_unsafe_ids_are_not_found(service, audit_id):

    with pytest.raises(FileNotFoundError):
        service.get_audit(audit_id)


# ---------------------------------------------------------
# RECOVERY
# ---------------------------------------------------------

CORE_REPORTS = (
    "base_self_check.json",
    "unified_risk_assessment.json",
    "explainability_report.json",
)

VALID_FINAL_REPORT = {
    "overall_assessment": {
        "risk_score": 12.5,
        "classification": "LOW",
        "evidence_coverage": 60.0,
    },
    "component_scores": {"static": 10.0},
}


def write_reports(service, audit_id, final=VALID_FINAL_REPORT, extra=(), html=True):

    directory = service.audit_directory(audit_id)

    for filename in CORE_REPORTS + tuple(extra):
        (directory / filename).write_text("{}", encoding="utf-8")

    if final is not None:
        (directory / "final_modelaudit_report.json").write_text(
            json.dumps(final), encoding="utf-8"
        )

    if html:
        (directory / "final_modelaudit_report.html").write_text(
            "<html></html>", encoding="utf-8"
        )


def test_recovery_rebuilds_stages_from_modules(service):

    audit_id = write_audit(service, status="FAILED", error="crash")
    write_reports(service, audit_id, extra=["static_analysis.json"])

    service.recover_failed_audit(audit_id)

    stored = service.get_audit(audit_id)

    assert stored["status"] == "COMPLETED"
    assert stored["recovered"] is True
    assert stored["error"] is None
    assert stored["completed_stages"] == [
        "integrity",
        "static",
        "risk_assessment",
        "explainability",
        "reporting",
    ]
    assert stored["skipped_stages"] == ["activation", "behavioral", "triggers"]
    assert stored["result"]["risk_assessment"]["overall_score"] == 12.5
    assert stored["result"]["risk_assessment"]["classification"] == "LOW"


def test_recovery_needs_enabled_module_reports(service):

    audit_id = write_audit(service, status="FAILED")
    write_reports(service, audit_id)  # static enabled but its report is missing

    with pytest.raises(FileNotFoundError, match="Missing static report"):
        service.recover_failed_audit(audit_id)

    assert service.get_audit(audit_id)["status"] == "FAILED"


def test_recovery_needs_html_when_it_was_requested(service):

    audit_id = write_audit(service, status="FAILED")
    write_reports(service, audit_id, extra=["static_analysis.json"], html=False)

    with pytest.raises(FileNotFoundError, match="HTML report was requested"):
        service.recover_failed_audit(audit_id)


def test_recovery_without_html_when_it_was_not_requested(service):

    audit_id = write_audit(
        service, status="FAILED", configuration={"generate_html": False}
    )
    write_reports(service, audit_id, extra=["static_analysis.json"], html=False)

    service.recover_failed_audit(audit_id)

    stored = service.get_audit(audit_id)

    assert stored["status"] == "COMPLETED"
    assert stored["result"]["html_report"] is None


@pytest.mark.parametrize(
    "final, message",
    [
        ([], "invalid structure"),
        ({}, "missing overall assessment"),
        ({"overall_assessment": {"risk_score": "high", "classification": "LOW"}},
         "invalid risk score"),
        ({"overall_assessment": {"risk_score": 3, "classification": None}},
         "invalid classification"),
    ],
)
def test_recovery_rejects_a_broken_final_report(service, final, message):

    audit_id = write_audit(service, status="FAILED")
    write_reports(service, audit_id, final=final, extra=["static_analysis.json"])

    with pytest.raises(ValueError, match=message):
        service.recover_failed_audit(audit_id)


def test_only_failed_audits_can_be_recovered(service):

    audit_id = write_audit(service, status="RUNNING")

    with pytest.raises(ValueError, match="Only failed audits"):
        service.recover_failed_audit(audit_id)


def test_interrupted_queued_audit_without_reports_is_not_recoverable(service):

    audit_id = write_audit(service, status="QUEUED")

    [entry] = service.mark_interrupted_audits()

    assert entry == {"audit_id": audit_id, "recoverable": False}

    stored = service.get_audit(audit_id)

    assert stored["status"] == "FAILED"
    assert stored["interrupted"] is True
    assert stored["recoverable"] is False
    assert "queued" in stored["error"]
