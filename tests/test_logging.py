"""
Tests for structured logging: the JSON log file, the console format,
request logging, and the audit lifecycle events.
"""

import json
import logging

import pytest
from fastapi.testclient import TestClient

import api.services.audit_service as service_module
from api.logging_setup import (
    ConsoleFormatter,
    get_logger,
    log_event,
    setup_logging,
)
from api.main import app


@pytest.fixture
def log_file(tmp_path, monkeypatch):
    """Send logs to a temporary file for one test."""

    path = tmp_path / "logs" / "modelaudit.log"

    monkeypatch.setenv("MODELAUDIT_LOG_FILE", str(path))
    monkeypatch.setenv("MODELAUDIT_LOG_LEVEL", "DEBUG")

    setup_logging()

    yield path

    monkeypatch.setenv("MODELAUDIT_LOG_FILE", "off")
    monkeypatch.delenv("MODELAUDIT_LOG_LEVEL")
    setup_logging()


def read_events(path):

    for handler in get_logger().handlers:
        handler.flush()

    return [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def test_events_are_written_as_json_lines(log_file):

    log_event(get_logger("test"), "thing.happened", audit_id="abc", count=3)

    [entry] = read_events(log_file)

    assert entry["event"] == "thing.happened"
    assert entry["level"] == "INFO"
    assert entry["logger"] == "modelaudit.test"
    assert entry["audit_id"] == "abc"
    assert entry["count"] == 3
    assert entry["time"]


def test_exceptions_are_included(log_file):

    try:
        raise ValueError("boom")
    except ValueError as error:
        log_event(
            get_logger("test"),
            "thing.failed",
            level=logging.ERROR,
            exc_info=error,
        )

    [entry] = read_events(log_file)

    assert entry["level"] == "ERROR"
    assert "ValueError: boom" in entry["exception"]


def test_console_line_is_readable():

    record = logging.LogRecord(
        "modelaudit.audits", logging.INFO, __file__, 1,
        "audit.started", None, None,
    )
    record.fields = {"audit_id": "abc", "name": "My audit", "skipped": None}

    line = ConsoleFormatter().format(record)

    assert "INFO" in line
    assert 'audit.started audit_id=abc name="My audit"' in line
    assert "skipped" not in line


def test_setup_twice_does_not_duplicate_handlers(log_file):

    setup_logging()
    setup_logging()

    marked = [
        handler for handler in get_logger().handlers
        if getattr(handler, "_modelaudit_handler", False)
    ]

    assert len(marked) == 2  # console + file


def test_file_logging_can_be_turned_off(tmp_path, monkeypatch):

    monkeypatch.setenv("MODELAUDIT_LOG_FILE", "off")

    setup_logging()

    # Only our own handlers count; pytest adds capture handlers too.
    ours = [
        handler for handler in get_logger().handlers
        if getattr(handler, "_modelaudit_handler", False)
    ]

    assert len(ours) == 1
    assert not isinstance(ours[0], logging.FileHandler)


def test_requests_are_logged_without_query_strings(log_file, tmp_path, monkeypatch):

    runs = tmp_path / "audit_runs"
    runs.mkdir()
    monkeypatch.setattr(service_module, "AUDIT_RUNS_DIR", runs)

    client = TestClient(app)

    client.get("/api/audits?token=secret-value")
    client.post("/api/audits/not-a-uuid/cancel")

    requests = [e for e in read_events(log_file) if e["event"] == "request"]

    assert requests[0]["method"] == "GET"
    assert requests[0]["path"] == "/api/audits"
    assert requests[0]["status"] == 200
    assert requests[0]["level"] == "DEBUG"
    assert "duration_ms" in requests[0]

    assert requests[1]["status"] == 404
    assert requests[1]["level"] == "WARNING"

    assert "secret-value" not in log_file.read_text(encoding="utf-8")


def test_failed_login_is_logged_without_the_password(log_file, monkeypatch):

    monkeypatch.setenv("MODELAUDIT_PASSWORD", "real password")

    TestClient(app).post("/api/auth/login", json={"password": "guess-123"})

    text = log_file.read_text(encoding="utf-8")
    events = [e["event"] for e in read_events(log_file)]

    assert "auth.login_failed" in events
    assert "guess-123" not in text
    assert "real password" not in text


class OneStageExecutor:

    error = None

    def __init__(self, base_dir, candidate_dir, report_dir, modules, configuration):
        pass

    def run(self, progress_callback=None, should_cancel=None):

        progress_callback({"stage": "INGESTION", "progress": 5})
        progress_callback({"stage": "INGESTION", "progress": 6})
        progress_callback({"stage": "STATIC_ANALYSIS", "progress": 15})

        if OneStageExecutor.error:
            raise OneStageExecutor.error

        return {
            "completed_stages": ["integrity"],
            "skipped_stages": [],
            "risk_assessment": {"overall_score": 12.5, "classification": "LOW"},
        }


class Later:
    """Holds the job; run() runs it after submit_audit has returned."""

    def __init__(self):
        self.jobs = []

    def submit(self, function, *args):
        self.jobs.append((function, args))

    def run(self):
        while self.jobs:
            function, args = self.jobs.pop(0)
            function(*args)


@pytest.fixture
def inline_service(tmp_path, monkeypatch, log_file):

    runs = tmp_path / "audit_runs"
    runs.mkdir()

    monkeypatch.setattr(service_module, "AUDIT_RUNS_DIR", runs)
    monkeypatch.setattr(service_module, "AuditExecutor", OneStageExecutor)
    monkeypatch.setenv("MODELAUDIT_MODELS_DIR", str(tmp_path))

    OneStageExecutor.error = None

    service = service_module.AuditService()
    service.executor.shutdown(wait=False)
    service.executor = Later()

    return service


def test_audit_lifecycle_is_logged(inline_service, checkpoints, log_file):

    base, candidate = checkpoints

    audit_id = inline_service.submit_audit(str(base), str(candidate))["audit_id"]
    inline_service.executor.run()

    events = [
        e for e in read_events(log_file)
        if e.get("audit_id") == audit_id
    ]
    names = [e["event"] for e in events]

    assert names == [
        "audit.submitted",
        "audit.started",
        "audit.stage",
        "audit.stage",
        "audit.completed",
    ]

    # A stage is logged once, not on every progress update.
    stages = [e["stage"] for e in events if e["event"] == "audit.stage"]
    assert stages == ["INGESTION", "STATIC_ANALYSIS"]

    completed = next(e for e in events if e["event"] == "audit.completed")
    assert completed["risk_score"] == 12.5
    assert completed["classification"] == "LOW"

    submitted = next(e for e in events if e["event"] == "audit.submitted")
    assert submitted["base"] == "base"
    assert submitted["candidate"] == "candidate"


def test_audit_failure_is_logged_with_its_stage(inline_service, checkpoints, log_file):

    OneStageExecutor.error = RuntimeError("model would not load")

    base, candidate = checkpoints

    audit_id = inline_service.submit_audit(str(base), str(candidate))["audit_id"]
    inline_service.executor.run()

    [failed] = [
        e for e in read_events(log_file)
        if e["event"] == "audit.failed" and e.get("audit_id") == audit_id
    ]

    assert failed["level"] == "ERROR"
    assert failed["stage"] == "STATIC_ANALYSIS"
    assert "model would not load" in failed["error"]
    assert "RuntimeError" in failed["exception"]


def test_rejected_audit_is_logged(inline_service, log_file):

    with pytest.raises(ValueError):
        inline_service.submit_audit("", "candidate")

    [rejected] = [
        e for e in read_events(log_file) if e["event"] == "audit.rejected"
    ]

    assert rejected["level"] == "WARNING"
    assert "required" in rejected["reason"]
