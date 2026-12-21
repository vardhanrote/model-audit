"""
Tests for cancelling and deleting audits: the AuditService rules and
the POST /api/audits/{id}/cancel and DELETE /api/audits/{id} routes.

The worker thread pool is replaced with a queue the test runs by hand,
and AuditExecutor with a stand-in that checks for cancellation between
two pretend stages, the way the real executor does.
"""

import json
import uuid

import pytest
from fastapi.testclient import TestClient

import api.services.audit_service as service_module
from api.main import app
from api.services.audit_executor import AuditExecutor
from api.services.audit_service import AuditService


# ---------------------------------------------------------
# STAND-INS
# ---------------------------------------------------------

class ManualExecutor:

    def __init__(self):
        self.jobs = []

    def submit(self, function, *args):
        self.jobs.append((function, args))

    def run_next(self):
        function, args = self.jobs.pop(0)
        function(*args)


class SteppingExecutor:
    """
    Runs two pretend stages. `between_stages` (set by a test) runs
    after the first one, which is where a user would press Cancel.
    """

    between_stages = None
    stages_run = []

    def __init__(self, base_dir, candidate_dir, report_dir, modules, configuration):
        pass

    def run(self, progress_callback=None, should_cancel=None):

        AuditExecutor.check_cancelled(should_cancel, "INGESTION")
        progress_callback({"stage": "INGESTION", "progress": 5})
        SteppingExecutor.stages_run.append("INGESTION")

        if SteppingExecutor.between_stages:
            SteppingExecutor.between_stages()

        AuditExecutor.check_cancelled(should_cancel, "STATIC_ANALYSIS")
        progress_callback({"stage": "STATIC_ANALYSIS", "progress": 15})
        SteppingExecutor.stages_run.append("STATIC_ANALYSIS")

        return {"completed_stages": ["integrity", "static"], "skipped_stages": []}


@pytest.fixture
def runs_dir(tmp_path, monkeypatch):

    directory = tmp_path / "audit_runs"
    directory.mkdir()

    monkeypatch.setattr(service_module, "AUDIT_RUNS_DIR", directory)
    monkeypatch.setattr(service_module, "AuditExecutor", SteppingExecutor)
    monkeypatch.setenv("MODELAUDIT_MODELS_DIR", str(tmp_path))

    SteppingExecutor.between_stages = None
    SteppingExecutor.stages_run = []

    return directory


@pytest.fixture
def service(runs_dir, monkeypatch):

    instance = AuditService()
    instance.executor.shutdown(wait=False)
    instance.executor = ManualExecutor()

    # The API routes use the module-level service.
    monkeypatch.setattr(service_module.audit_service, "executor", instance.executor)

    return instance


@pytest.fixture
def client(runs_dir):
    return TestClient(app)


def submit(service, checkpoints):

    base, candidate = checkpoints

    return service.submit_audit(str(base), str(candidate))["audit_id"]


def write_audit(runs_dir, status, **extra):

    audit_id = str(uuid.uuid4())
    directory = runs_dir / audit_id
    directory.mkdir()

    metadata = {
        "audit_id": audit_id,
        "audit_name": "Stored audit",
        "status": status,
        "stage": status,
        "progress": 50,
        "created_at": "2026-12-21T00:00:00+00:00",
        "modules": {},
        "configuration": {},
    }
    metadata.update(extra)

    (directory / "audit_metadata.json").write_text(
        json.dumps(metadata), encoding="utf-8"
    )
    (directory / "static_analysis.json").write_text("{}", encoding="utf-8")

    return audit_id


def read_status(runs_dir, audit_id):

    return json.loads(
        (runs_dir / audit_id / "audit_metadata.json").read_text(encoding="utf-8")
    )


# ---------------------------------------------------------
# CANCEL (SERVICE)
# ---------------------------------------------------------

def test_cancel_queued_audit_stops_it_before_it_starts(service, checkpoints):

    audit_id = submit(service, checkpoints)

    cancelled = service.cancel_audit(audit_id)

    assert cancelled["status"] == "CANCELLED"
    assert cancelled["cancelled_at"]

    # The worker picks it up, sees it was cancelled and does nothing.
    service.executor.run_next()

    assert SteppingExecutor.stages_run == []
    assert service.get_audit(audit_id)["status"] == "CANCELLED"
    assert service.active_audit_id is None


def test_cancel_running_audit_stops_between_stages(service, checkpoints):

    audit_id = submit(service, checkpoints)

    seen = {}

    def press_cancel():
        seen["response"] = service.cancel_audit(audit_id)

    SteppingExecutor.between_stages = press_cancel

    service.executor.run_next()

    # While the first stage was finishing it was still RUNNING.
    assert seen["response"]["status"] == "RUNNING"
    assert seen["response"]["cancel_requested"] is True

    # The second stage never started.
    assert SteppingExecutor.stages_run == ["INGESTION"]

    stored = service.get_audit(audit_id)

    assert stored["status"] == "CANCELLED"
    assert stored["stage"] == "CANCELLED"
    assert "static analysis" in stored["message"]
    assert service.active_audit_id is None


def test_new_audit_can_start_after_a_cancel(service, checkpoints):

    first = submit(service, checkpoints)
    service.cancel_audit(first)
    service.executor.run_next()

    second = submit(service, checkpoints)

    assert service.active_audit_id == second


@pytest.mark.parametrize("status", ["COMPLETED", "FAILED", "CANCELLED"])
def test_only_queued_or_running_audits_can_be_cancelled(service, runs_dir, status):

    audit_id = write_audit(runs_dir, status)

    with pytest.raises(ValueError, match="Only queued or running"):
        service.cancel_audit(audit_id)


def test_cancel_unknown_audit_is_not_found(service):

    with pytest.raises(FileNotFoundError):
        service.cancel_audit(str(uuid.uuid4()))


def test_orphaned_running_audit_is_cancelled_at_once(service, runs_dir):

    # Left RUNNING with no worker behind it (not this process's audit).
    audit_id = write_audit(runs_dir, "RUNNING")

    assert service.cancel_audit(audit_id)["status"] == "CANCELLED"


def test_restart_during_cancel_marks_audit_cancelled(service, runs_dir):

    audit_id = write_audit(runs_dir, "RUNNING", cancel_requested=True)

    service.mark_interrupted_audits()

    assert read_status(runs_dir, audit_id)["status"] == "CANCELLED"


# ---------------------------------------------------------
# DELETE (SERVICE)
# ---------------------------------------------------------

@pytest.mark.parametrize("status", ["COMPLETED", "FAILED", "CANCELLED"])
def test_delete_removes_the_run_folder(service, runs_dir, status):

    audit_id = write_audit(runs_dir, status)

    deleted = service.delete_audit(audit_id)

    assert deleted["audit_id"] == audit_id
    assert not (runs_dir / audit_id).exists()
    assert service.list_audits() == []


@pytest.mark.parametrize("status", ["QUEUED", "RUNNING"])
def test_delete_refuses_queued_or_running_audits(service, runs_dir, status):

    audit_id = write_audit(runs_dir, status)

    with pytest.raises(RuntimeError, match="still queued or running"):
        service.delete_audit(audit_id)

    assert (runs_dir / audit_id).exists()


def test_delete_refuses_the_active_audit(service, checkpoints, runs_dir):

    audit_id = submit(service, checkpoints)

    with pytest.raises(RuntimeError):
        service.delete_audit(audit_id)

    assert (runs_dir / audit_id).exists()


@pytest.mark.parametrize(
    "audit_id",
    ["..", "../audit_runs", "not-a-uuid", str(uuid.uuid4())],
)
def test_delete_unknown_or_unsafe_ids_are_not_found(service, runs_dir, audit_id):

    with pytest.raises(FileNotFoundError):
        service.delete_audit(audit_id)

    assert runs_dir.exists()


def test_delete_leaves_other_audits_alone(service, runs_dir):

    keep = write_audit(runs_dir, "COMPLETED")
    remove = write_audit(runs_dir, "COMPLETED")

    service.delete_audit(remove)

    assert (runs_dir / keep).exists()
    assert [a["audit_id"] for a in service.list_audits()] == [keep]


# ---------------------------------------------------------
# ROUTES
# ---------------------------------------------------------

def test_cancel_route_for_queued_audit(client, service, checkpoints, monkeypatch):

    monkeypatch.setattr(service_module.audit_service, "active_audit_id", None)

    base, candidate = checkpoints
    created = client.post(
        "/api/audits",
        json={"base_path": str(base), "candidate_path": str(candidate)},
    ).json()["audit"]

    response = client.post(f"/api/audits/{created['audit_id']}/cancel")

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"
    assert response.json()["audit"]["status"] == "CANCELLED"

    # Let the queued job see the cancel and free the slot.
    service.executor.run_next()

    assert service_module.audit_service.active_audit_id is None


def test_cancel_route_conflict_and_not_found(client, runs_dir):

    finished = write_audit(runs_dir, "COMPLETED")

    assert client.post(f"/api/audits/{finished}/cancel").status_code == 409
    assert client.post(f"/api/audits/{uuid.uuid4()}/cancel").status_code == 404


def test_delete_route(client, runs_dir):

    audit_id = write_audit(runs_dir, "FAILED")

    response = client.delete(f"/api/audits/{audit_id}")

    assert response.status_code == 200
    assert response.json()["status"] == "deleted"
    assert not (runs_dir / audit_id).exists()
    assert client.get(f"/api/audits/{audit_id}").status_code == 404


def test_delete_route_refuses_running_audit(client, runs_dir, monkeypatch):

    monkeypatch.setattr(service_module.audit_service, "active_audit_id", None)

    audit_id = write_audit(runs_dir, "RUNNING")

    response = client.delete(f"/api/audits/{audit_id}")

    assert response.status_code == 409
    assert (runs_dir / audit_id).exists()


def test_delete_route_unknown_audit(client, runs_dir):

    assert client.delete(f"/api/audits/{uuid.uuid4()}").status_code == 404
    assert client.delete("/api/audits/not-a-uuid").status_code == 404
