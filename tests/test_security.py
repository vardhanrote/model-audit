"""
Tests for the optional password, the production docs switch, and the
models directory restriction (including GET /api/models).
"""

import json
import shutil
import uuid

import pytest
from fastapi.testclient import TestClient

import api.services.audit_service as audit_service_module
from api import auth
from api.main import app, create_app
from api.services.audit_service import AuditService, audit_service

from conftest import FIXTURES_DIR


PASSWORD = "correct horse battery staple"


@pytest.fixture
def runs_dir(tmp_path, monkeypatch):

    directory = tmp_path / "audit_runs"
    directory.mkdir()

    monkeypatch.setattr(audit_service_module, "AUDIT_RUNS_DIR", directory)
    monkeypatch.setattr(audit_service, "active_audit_id", None)

    return directory


@pytest.fixture
def client(runs_dir):
    return TestClient(app)


@pytest.fixture
def password(monkeypatch):
    monkeypatch.setenv("MODELAUDIT_PASSWORD", PASSWORD)
    return PASSWORD


def login(client, value=PASSWORD):
    return client.post("/api/auth/login", json={"password": value})


def make_model(root, name, weights=1):

    folder = root / name
    folder.mkdir(parents=True)

    for index in range(weights):
        suffix = "" if index == 0 else f"-{index}"
        shutil.copy(
            FIXTURES_DIR / "base.safetensors",
            folder / f"model{suffix}.safetensors",
        )

    return folder


# ---------------------------------------------------------
# PASSWORD
# ---------------------------------------------------------

def test_without_password_everything_is_open(client):

    assert client.get("/api/audits").status_code == 200

    status = client.get("/api/auth/status").json()

    assert status == {"auth_required": False, "authenticated": True}


def test_login_without_password_says_none_is_needed(client):

    body = login(client, "anything").json()

    assert body["auth_required"] is False
    assert body["token"] is None


def test_password_blocks_api_routes(client, password):

    response = client.get("/api/audits")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert client.get("/api/models").status_code == 401
    assert client.delete(f"/api/audits/{uuid.uuid4()}").status_code == 401


def test_health_and_auth_routes_stay_public(client, password):

    assert client.get("/api/health").status_code == 200
    assert client.get("/api/health").json()["auth_required"] is True

    status = client.get("/api/auth/status").json()

    assert status == {"auth_required": True, "authenticated": False}


def test_wrong_password_is_refused(client, password):

    response = login(client, "nope")

    assert response.status_code == 401
    assert "token" not in response.json()


def test_login_returns_a_working_token(client, password):

    body = login(client).json()

    assert body["auth_required"] is True
    assert body["expires_at"]

    headers = {"Authorization": f"Bearer {body['token']}"}

    assert client.get("/api/audits", headers=headers).status_code == 200
    assert client.get(
        "/api/auth/status", headers=headers
    ).json()["authenticated"] is True


def test_token_in_query_works_for_get_only(client, password, runs_dir):

    token = login(client).json()["token"]

    assert client.get(f"/api/audits?token={token}").status_code == 200

    # A POST must use the header.
    response = client.post(
        f"/api/audits/{uuid.uuid4()}/cancel?token={token}"
    )

    assert response.status_code == 401


def test_forged_and_tampered_tokens_are_refused(client, password):

    token = login(client).json()["token"]
    expires, signature = token.split(".", 1)

    for bad in (
        "garbage",
        f"{int(expires) + 3600}.{signature}",
        f"{expires}.{signature[:-2]}xx",
        f"{expires}.",
    ):
        response = client.get(
            "/api/audits", headers={"Authorization": f"Bearer {bad}"}
        )
        assert response.status_code == 401, bad


def test_changing_the_password_signs_everyone_out(client, password, monkeypatch):

    token = login(client).json()["token"]

    monkeypatch.setenv("MODELAUDIT_PASSWORD", "a new password")

    response = client.get(
        "/api/audits", headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 401


def test_tokens_expire(password, monkeypatch):

    monkeypatch.setenv("MODELAUDIT_SESSION_HOURS", "1")

    token, expires = auth.create_token(now=1_000_000)

    assert expires == 1_000_000 + 3600
    assert auth.verify_token(token, now=1_000_000 + 3599)
    assert not auth.verify_token(token, now=1_000_000 + 3600)


def test_repeated_failures_are_throttled(client, password):

    for _ in range(auth.MAX_FAILED_LOGINS):
        assert login(client, "wrong").status_code == 401

    response = login(client)

    assert response.status_code == 429
    assert int(response.headers["retry-after"]) > 0


def test_throttle_window_expires():

    throttle = auth.LoginThrottle(limit=2, window_seconds=60)

    throttle.record_failure("client", now=0)
    throttle.record_failure("client", now=10)

    assert throttle.retry_after("client", now=20) > 0
    assert throttle.retry_after("client", now=61) == 0
    assert throttle.retry_after("someone-else", now=20) == 0


def test_cors_preflight_is_not_blocked(client, password):

    response = client.options(
        "/api/audits",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )

    assert response.status_code == 200


# ---------------------------------------------------------
# API DOCS IN PRODUCTION
# ---------------------------------------------------------

def test_docs_are_on_by_default():

    client = TestClient(create_app())

    assert client.get("/docs").status_code == 200
    assert client.get("/redoc").status_code == 200
    assert client.get("/openapi.json").status_code == 200
    assert client.get("/").json()["documentation"] == "/docs"


def test_docs_are_off_in_production(monkeypatch):

    monkeypatch.setenv("MODELAUDIT_ENV", "production")

    client = TestClient(create_app())

    assert client.get("/docs").status_code == 404
    assert client.get("/redoc").status_code == 404
    assert client.get("/openapi.json").status_code == 404
    assert client.get("/").json()["documentation"] is None
    assert client.get("/api/health").json()["environment"] == "production"


def test_docs_can_be_forced_on_in_production(monkeypatch):

    monkeypatch.setenv("MODELAUDIT_ENV", "production")
    monkeypatch.setenv("MODELAUDIT_ENABLE_DOCS", "true")

    assert TestClient(create_app()).get("/docs").status_code == 200


# ---------------------------------------------------------
# MODELS DIRECTORY
# ---------------------------------------------------------

@pytest.fixture
def models_root(tmp_path, monkeypatch):

    root = tmp_path / "models"
    root.mkdir()

    monkeypatch.setenv("MODELAUDIT_MODELS_DIR", str(root))

    return root


def test_folder_names_resolve_inside_the_models_directory(models_root):

    make_model(models_root, "base")

    checkpoint = AuditService.validate_checkpoint("base", "Base")

    assert checkpoint["path"] == str((models_root / "base").resolve())


def test_absolute_path_inside_the_models_directory_is_allowed(models_root):

    folder = make_model(models_root, "base")

    checkpoint = AuditService.validate_checkpoint(str(folder), "Base")

    assert checkpoint["path"] == str(folder.resolve())


@pytest.mark.parametrize(
    "path",
    [
        "../outside",
        "base/../../outside",
        ".",
        "",
    ],
)
def test_paths_that_escape_the_models_directory_are_refused(
    models_root, tmp_path, path
):

    make_model(tmp_path, "outside")
    make_model(models_root, "base")

    with pytest.raises(ValueError):
        AuditService.validate_checkpoint(path, "Base")


def test_absolute_path_outside_the_models_directory_is_refused(
    models_root, tmp_path
):

    outside = make_model(tmp_path, "outside")

    with pytest.raises(ValueError, match="inside the models directory"):
        AuditService.validate_checkpoint(str(outside), "Base")


def test_symlink_pointing_outside_is_refused(models_root, tmp_path):

    outside = make_model(tmp_path, "outside")

    try:
        (models_root / "sneaky").symlink_to(outside, target_is_directory=True)
    except (OSError, NotImplementedError):
        pytest.skip("Symbolic links are not available here.")

    with pytest.raises(ValueError, match="inside the models directory"):
        AuditService.validate_checkpoint("sneaky", "Base")


def test_validate_route_refuses_outside_paths(client, models_root, tmp_path):

    outside = make_model(tmp_path, "outside")
    make_model(models_root, "candidate")

    response = client.post(
        "/api/audits/validate",
        json={"base_path": str(outside), "candidate_path": "candidate"},
    )

    assert response.status_code == 400
    assert "inside the models directory" in response.json()["detail"]


def test_validate_route_accepts_folder_names(client, models_root):

    make_model(models_root, "base")
    make_model(models_root, "candidate")

    response = client.post(
        "/api/audits/validate",
        json={"base_path": "base", "candidate_path": "candidate"},
    )

    assert response.status_code == 200


def test_models_route_lists_folders_with_their_problems(client, models_root):

    make_model(models_root, "base")
    make_model(models_root, "candidate")
    make_model(models_root, "sharded", weights=2)
    (models_root / "empty").mkdir()
    (models_root / ".cache").mkdir()
    (models_root / "notes.txt").write_text("not a model")

    body = client.get("/api/models").json()

    assert body["models_dir"] == str(models_root.resolve())
    assert body["exists"] is True

    by_name = {model["name"]: model for model in body["models"]}

    assert list(by_name) == ["base", "candidate", "empty", "sharded"]
    assert by_name["base"]["usable"] is True
    assert by_name["base"]["safetensors_files"] == ["model.safetensors"]
    assert by_name["empty"]["usable"] is False
    assert "no safetensors" in by_name["empty"]["problem"]
    assert by_name["sharded"]["usable"] is False


def test_models_route_with_missing_directory(client, tmp_path, monkeypatch):

    monkeypatch.setenv("MODELAUDIT_MODELS_DIR", str(tmp_path / "missing"))

    body = client.get("/api/models").json()

    assert body["exists"] is False
    assert body["models"] == []


def test_relative_models_dir_is_taken_from_the_project(monkeypatch):

    from api import config

    monkeypatch.setenv("MODELAUDIT_MODELS_DIR", "my_models")

    assert config.models_dir() == config.PROJECT_ROOT / "my_models"


def test_submitted_audit_stores_the_resolved_path(models_root, runs_dir):

    make_model(models_root, "base")
    make_model(models_root, "candidate")

    service = AuditService()
    service.executor.shutdown(wait=False)

    class Holder:
        def submit(self, *args):
            pass

    service.executor = Holder()

    metadata = service.submit_audit("base", "candidate")

    stored = json.loads(
        (runs_dir / metadata["audit_id"] / "audit_metadata.json").read_text(
            encoding="utf-8"
        )
    )

    assert stored["base_path"] == str((models_root / "base").resolve())
