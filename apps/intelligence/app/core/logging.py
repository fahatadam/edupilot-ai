import json
import logging
import re
from datetime import UTC, datetime

from app.core.constants import SILENCED_EXTERNAL_LOGGERS

_ALLOWED_EXTRA_FIELDS = ("request_id", "method", "status", "duration_ms")
_BEARER_PATTERN = re.compile(r"(Bearer\s+)[^\s\"']+", re.IGNORECASE)


def sanitize_log_event(message: str) -> str:
    """Strip any accidental bearer token pattern from an operational event string."""
    return _BEARER_PATTERN.sub(r"\1[REDACTED]", message)


class JsonFormatter(logging.Formatter):
    """Structured JSON logger emitting allowlisted operational fields only."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "event": sanitize_log_event(record.getMessage()),
        }
        for key in _ALLOWED_EXTRA_FIELDS:
            if hasattr(record, key):
                payload[key] = getattr(record, key)
        return json.dumps(payload)


class TextFormatter(logging.Formatter):
    """Concise plain-text formatter for local development, using allowlisted fields only."""

    def format(self, record: logging.LogRecord) -> str:
        parts = [
            datetime.now(UTC).isoformat(),
            record.levelname,
            sanitize_log_event(record.getMessage()),
        ]
        for key in _ALLOWED_EXTRA_FIELDS:
            if hasattr(record, key):
                parts.append(f"{key}={getattr(record, key)}")
        return " ".join(parts)


def configure_logging(level: str, log_format: str = "json") -> logging.Logger:
    logger = logging.getLogger("edupilot")
    logger.setLevel(level)
    logger.propagate = False
    formatter: logging.Formatter = TextFormatter() if log_format == "text" else JsonFormatter()
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(formatter)
        logger.addHandler(handler)
    else:
        for existing in logger.handlers:
            existing.setFormatter(formatter)
    for external in SILENCED_EXTERNAL_LOGGERS:
        logging.getLogger(external).setLevel(logging.WARNING)
    return logger
