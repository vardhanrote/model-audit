import json
import uuid

import pytest
from fastapi.testclient import TestClient

import api.services.audit_service as audit_service_module
from api.main import app
from api.services.audit_service import (
    HTML_REPORT_FILENAME,
    STAGE_REPORTS,
    audit_service,
)


# ---------------------------------------------------------
# FIXTURES
# ---------------------------------------------------------

@pytest.fixture
def runs_dir(tmp_path, monkeypatch):
    """Point the audit service at an empty temporary runs directory."""

    directory = tmp_path / "audit_runs"
    directory.mkdir()

    monkeypatch.setattr(audit_service_module, "AUDIT_RUNS_DIR", directory)
    monkeypatch.setattr(audit_service, "active_audit_id", None)

    return directory


@pytest.fixture
def client(runs_dir):
    # Not used as a context manager, so the startup hook does not run
    # here; it is tested on its own below.
    return TestClient(app)


def make_audit(runs_dir, status="COMPLETED", reports=(), html=False, **extra):

    audit_id = str(uuid.uuid4())
    directory = runs_dir / audit_id
    directory.mkdir()

    metadata = {
        "audit_id": audit_id,
        "audit_name": "Test audit",
        "status": status,
        "stage": status,
        "progress": 100 if status == "COMPLETED" else 40,
        "message": "",
        "created_at": "2026-12-21T00:00:00+00:00",
        "started_at": "2026-12-21T00:00:01+00:00",
        "completed_at": None,
        "base_path": "/models/base",
        "candidate_path": "/models/candidate",
        "modules": {
            "integrity": True,
            "static": True,
            "activation": False,
            "behavioral": False,
            "triggers": False,
        },
        "configuration": {"generate_html": html},
        "completed_stages": [],
        "skipped_stages": [],
        "error": None,
        "result": None,
    }
    metadata.update(extra)

    (directory / "audit_metadata.json").write_text(
        json.dumps(metadata), encoding="utf-8"
    )

    for stage in reports:
        content = {"stage": stage}
        if stage == "final":
            content = {
                "overall_assessment": {
                    "risk_score": 42.0,
                    "classification": "MODERATE",
                    "evidence_coverage": 60.0,
                },
                "component_scores": {},
            }
        (directory / STAGE_REPORTS[stage]).write_text(
            json.dumps(content), encoding="utf-8"
        )

    if html:
        (directory / HTML_REPORT_FILENAME).write_text(
            "<html><body>report</body></html>", encoding="utf-8"
        )

    return audit_id


RECOVERABLE_REPORTS = (
    "integrity",
    "static",
    "risk_assessment",
    "explainability",
    "final",
)


def read_status(runs_dir, audit_id):
    return json.loads(
        (runs_dir / audit_id / "audit_metadata.json").read_text(encoding="utf-8")
    )


# ---------------------------------------------------------
# STAGE REPORTS
# ---------------------------------------------------------

def test_list_reports_shows_availability(client, runs_dir):

    audit_id = make_audit(runs_dir, reports=("integrity", "static"), html=True)

    response = client.get(f"/api/audits/{audit_id}/reports")

    assert response.status_code == 200
    body = response.json()
    available = {s["stage"]: s["available"] for s in body["stages"]}
    assert available["integrity"] is True
    assert available["static"] is True
    assert available["activation"] is False
    assert available["final"] is False
    assert body["html_available"] is True


def test_get_stage_report_returns_json(client, runs_dir):

    audit_id = make_audit(runs_dir, reports=("static",))

    response = client.get(f"/api/audits/{audit_id}/reports/static")

    assert response.status_code == 200
    assert response.json()["data"] == {"stage": "static"}


def test_missing_stage_report_is_404(client, runs_dir):

    audit_id = make_audit(runs_dir)

    response = client.get(f"/api/audits/{audit_id}/reports/activation")

    assert response.status_code == 404


def test_unknown_stage_is_400(client, runs_dir):

    audit_id = make_audit(runs_dir)

    response = client.get(f"/api/audits/{audit_id}/reports/not_a_stage")

    assert response.status_code == 400


def test_unknown_or_invalid_audit_is_404(client, runs_dir):

    assert client.get(f"/api/audits/{uuid.uuid4()}/reports").status_code == 404
    assert client.get("/api/audits/not-a-uuid/reports/static").status_code == 404


def test_html_report_served_inline(client, runs_dir):

    audit_id = make_audit(runs_dir, html=True)

    response = client.get(f"/api/audits/{audit_id}/reports/html")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert response.headers["content-disposition"].startswith("inline")
    assert "report" in response.text


def test_missing_html_report_is_404(client, runs_dir):

    audit_id = make_audit(runs_dir)

    response = client.get(f"/api/audits/{audit_id}/reports/html")

    assert response.status_code == 404


# ---------------------------------------------------------
# RECOVERY
# ---------------------------------------------------------

def test_recover_failed_audit_with_reports(client, runs_dir):

    audit_id = make_audit(
        runs_dir, status="FAILED", reports=RECOVERABLE_REPORTS
    )

    response = client.post(f"/api/audits/{audit_id}/recover")

    assert response.status_code == 200
    audit = response.json()["audit"]
    assert audit["status"] == "COMPLETED"
    assert audit["recovered"] is True
    assert read_status(runs_dir, audit_id)["status"] == "COMPLETED"


def test_recover_completed_audit_is_409(client, runs_dir):

    audit_id = make_audit(runs_dir, status="COMPLETED", reports=RECOVERABLE_REPORTS)

    response = client.post(f"/api/audits/{audit_id}/recover")

    assert response.status_code == 409


def test_recover_failed_audit_missing_reports_is_409(client, runs_dir):

    audit_id = make_audit(runs_dir, status="FAILED", reports=("integrity",))

    response = client.post(f"/api/audits/{audit_id}/recover")

    assert response.status_code == 409
    assert read_status(runs_dir, audit_id)["status"] == "FAILED"


def test_recover_unknown_audit_is_404(client, runs_dir):

    response = client.post(f"/api/audits/{uuid.uuid4()}/recover")

    assert response.status_code == 404


# ---------------------------------------------------------
# STARTUP CLEANUP
# ---------------------------------------------------------

def test_startup_marks_interrupted_audits(runs_dir):

    running_with_reports = make_audit(
        runs_dir, status="RUNNING", reports=RECOVERABLE_REPORTS
    )
    running_bare = make_audit(runs_dir, status="RUNNING")
    queued = make_audit(runs_dir, status="QUEUED")
    completed = make_audit(runs_dir, status="COMPLETED")

    # Entering the client runs the app's startup (lifespan) hook.
    with TestClient(app):
        pass

    first = read_status(runs_dir, running_with_reports)
    assert first["status"] == "FAILED"
    assert first["interrupted"] is True
    assert first["recoverable"] is True

    second = read_status(runs_dir, running_bare)
    assert second["status"] == "FAILED"
    assert second["recoverable"] is False

    assert read_status(runs_dir, queued)["status"] == "FAILED"
    assert read_status(runs_dir, completed)["status"] == "COMPLETED"


def test_interrupted_audit_can_then_be_recovered(client, runs_dir):

    audit_id = make_audit(
        runs_dir, status="RUNNING", reports=RECOVERABLE_REPORTS
    )

    audit_service.mark_interrupted_audits()

    response = client.post(f"/api/audits/{audit_id}/recover")

    assert response.status_code == 200
    metadata = read_status(runs_dir, audit_id)
    assert metadata["status"] == "COMPLETED"
    assert "recoverable" not in metadata


def test_startup_skips_audit_running_in_this_process(runs_dir, monkeypatch):

    audit_id = make_audit(runs_dir, status="RUNNING")
    monkeypatch.setattr(audit_service, "active_audit_id", audit_id)

    assert audit_service.mark_interrupted_audits() == []
    assert read_status(runs_dir, audit_id)["status"] == "RUNNING"
