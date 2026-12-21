"""
Settings read from environment variables.

Every setting is optional. With none of them set, ModelAudit runs the
way it always has on a developer machine: no password, API docs on,
models read from ./models, logs written to ./logs/modelaudit.log.

Values are read when they are needed (not once at import), so tests
and a restarted server always see the current environment.
"""

import os
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]

DEFAULT_MODELS_DIR = PROJECT_ROOT / "models"
DEFAULT_LOG_FILE = PROJECT_ROOT / "logs" / "modelaudit.log"
DEFAULT_SESSION_HOURS = 12

PRODUCTION_VALUES = {"production", "prod"}
TRUE_VALUES = {"1", "true", "yes", "on"}


def _env(name, default=""):

    return os.environ.get(name, default).strip()


def app_environment():
    """MODELAUDIT_ENV: "development" (default) or "production"."""

    return _env("MODELAUDIT_ENV", "development").lower() or "development"


def is_production():

    return app_environment() in PRODUCTION_VALUES


def docs_enabled():
    """
    /docs, /redoc and /openapi.json are on in development and off in
    production. MODELAUDIT_ENABLE_DOCS=true turns them back on.
    """

    override = _env("MODELAUDIT_ENABLE_DOCS").lower()

    if override:
        return override in TRUE_VALUES

    return not is_production()


def app_password():
    """
    MODELAUDIT_PASSWORD: when set, every /api route except health and
    login needs a session token. Empty or unset means no password.
    """

    return os.environ.get("MODELAUDIT_PASSWORD", "")


def auth_enabled():

    return bool(app_password())


def session_hours():
    """MODELAUDIT_SESSION_HOURS: how long a login lasts (default 12)."""

    try:
        hours = float(_env("MODELAUDIT_SESSION_HOURS"))
    except ValueError:
        return DEFAULT_SESSION_HOURS

    return hours if hours > 0 else DEFAULT_SESSION_HOURS


def models_dir():
    """
    MODELAUDIT_MODELS_DIR: the only folder audits may read models
    from. Relative values are taken from the project folder.
    """

    value = _env("MODELAUDIT_MODELS_DIR")

    if not value:
        return DEFAULT_MODELS_DIR

    path = Path(value).expanduser()

    if not path.is_absolute():
        path = PROJECT_ROOT / path

    return path


def log_file():
    """
    MODELAUDIT_LOG_FILE: where logs are written. Set it to "none" or
    "off" to log to the console only. Relative values are taken from
    the project folder.
    """

    value = _env("MODELAUDIT_LOG_FILE")

    if not value:
        return DEFAULT_LOG_FILE

    if value.lower() in {"none", "off", "false", "0", "-"}:
        return None

    path = Path(value).expanduser()

    if not path.is_absolute():
        path = PROJECT_ROOT / path

    return path


def log_level():
    """MODELAUDIT_LOG_LEVEL: DEBUG, INFO (default), WARNING or ERROR."""

    return _env("MODELAUDIT_LOG_LEVEL", "INFO").upper() or "INFO"


def cors_origins():
    """
    MODELAUDIT_CORS_ORIGINS: comma-separated browser origins allowed to
    call the API. Defaults to the Vite dev server.
    """

    value = _env("MODELAUDIT_CORS_ORIGINS")

    if not value:
        return [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]

    return [origin.strip() for origin in value.split(",") if origin.strip()]
