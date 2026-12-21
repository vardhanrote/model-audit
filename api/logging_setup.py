"""
Structured logging for the API and audit runs.

Every record has an event name and key/value fields:

    log_event(logger, "audit.started", audit_id=..., modules=[...])

The console shows one readable line per event. The log file holds
one JSON object per line, so it can be searched or loaded later.
The file rotates at 5 MB and keeps 3 old files.
"""

import json
import logging
import sys

from datetime import datetime, timezone
from logging.handlers import RotatingFileHandler

from api import config


LOGGER_NAME = "modelaudit"

_HANDLER_MARK = "_modelaudit_handler"


def get_logger(name=None):

    if name:
        return logging.getLogger(f"{LOGGER_NAME}.{name}")

    return logging.getLogger(LOGGER_NAME)


def log_event(logger, event, level=logging.INFO, exc_info=None, **fields):
    """Log one event with structured fields."""

    logger.log(
        level,
        event,
        exc_info=exc_info,
        extra={"event": event, "fields": fields},
    )


def _format_value(value):

    if isinstance(value, (list, tuple)):
        return ",".join(str(item) for item in value)

    text = str(value)

    return f'"{text}"' if " " in text else text


class ConsoleFormatter(logging.Formatter):
    """2026-12-21 10:05:01 INFO  audit.started audit_id=... name="My audit" """

    def format(self, record):

        timestamp = datetime.fromtimestamp(record.created).strftime(
            "%Y-%m-%d %H:%M:%S"
        )

        fields = getattr(record, "fields", None) or {}

        parts = [
            timestamp,
            f"{record.levelname:<7}",
            record.getMessage(),
        ]

        parts.extend(
            f"{key}={_format_value(value)}"
            for key, value in fields.items()
            if value is not None
        )

        line = " ".join(parts)

        if record.exc_info:
            line += "\n" + self.formatException(record.exc_info)

        return line


class JsonFormatter(logging.Formatter):
    """One JSON object per line."""

    def format(self, record):

        entry = {
            "time": datetime.fromtimestamp(
                record.created, timezone.utc
            ).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "event": getattr(record, "event", None) or record.getMessage(),
        }

        entry.update(getattr(record, "fields", None) or {})

        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)

        return json.dumps(entry, default=str, ensure_ascii=False)


def setup_logging():
    """
    Attach the console and file handlers to the "modelaudit" logger.
    Safe to call more than once: earlier handlers are replaced, so a
    changed log file or level takes effect.
    """

    logger = logging.getLogger(LOGGER_NAME)

    for handler in list(logger.handlers):
        if getattr(handler, _HANDLER_MARK, False):
            logger.removeHandler(handler)
            handler.close()

    level = getattr(logging, config.log_level(), logging.INFO)

    logger.setLevel(level)

    # Keep records out of the root logger (uvicorn prints its own).
    logger.propagate = False

    console = logging.StreamHandler(sys.stderr)
    console.setFormatter(ConsoleFormatter())
    setattr(console, _HANDLER_MARK, True)
    logger.addHandler(console)

    path = config.log_file()

    if path is not None:

        path.parent.mkdir(parents=True, exist_ok=True)

        file_handler = RotatingFileHandler(
            path,
            maxBytes=5 * 1024 * 1024,
            backupCount=3,
            encoding="utf-8",
        )
        file_handler.setFormatter(JsonFormatter())
        setattr(file_handler, _HANDLER_MARK, True)
        logger.addHandler(file_handler)

    return logger
