import json
import logging
import math
import re
from datetime import UTC, date, datetime
from decimal import Decimal
from uuid import UUID

from app.core.constants import SILENCED_EXTERNAL_LOGGERS
from app.core.log_fields import ALLOWED_LOG_EXTRA_FIELDS

_ALLOWED_EXTRA_FIELDS = ALLOWED_LOG_EXTRA_FIELDS
_BEARER_PATTERN = re.compile(r"(Bearer\s+)[^\s\"']+", re.IGNORECASE)
_AUTH_HEADER_PATTERN = re.compile(
    r"(?i)\b(authorization\s*[:=]\s*)(?:(?:bearer|basic)\s+)?([^\s,;\"']+)"
)
_API_KEY_PATTERNS = (
    re.compile(r"AIza[0-9A-Za-z_-]{16,}"),
    re.compile(r"sk-[A-Za-z0-9_-]{16,}"),
)
_SECRET_ASSIGNMENT_PATTERN = re.compile(
    r"(?i)\b(api[_-]?key|access[_-]?token|auth[_-]?token|bearer[_-]?token|password|secret)"
    r"\b(\s*[:=]\s*)([^\s,;\"']+)"
)


def sanitize_log_event(message: str) -> str:
    """Redact accidental bearer, authorization, API-key, and credential fragments."""
    sanitized = _BEARER_PATTERN.sub(r"\1[REDACTED]", message)
    sanitized = _AUTH_HEADER_PATTERN.sub(r"\1[REDACTED]", sanitized)
    for pattern in _API_KEY_PATTERNS:
        sanitized = pattern.sub("[REDACTED]", sanitized)
    return _SECRET_ASSIGNMENT_PATTERN.sub(r"\1\2[REDACTED]", sanitized)


def _safe_log_value(value: object) -> object:
    if value is None or isinstance(value, (bool, int, str)):
        return sanitize_log_event(value) if isinstance(value, str) else value
    if isinstance(value, float):
        return value if math.isfinite(value) else "[FILTERED]"
    if isinstance(value, Decimal):
        return format(value, "f")
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, UUID):
        return str(value)
    return "[FILTERED]"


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
                payload[key] = _safe_log_value(getattr(record, key))
        return json.dumps(payload, allow_nan=False)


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
                parts.append(f"{key}={_safe_log_value(getattr(record, key))}")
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
