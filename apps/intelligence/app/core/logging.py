import json
import logging
from datetime import UTC, datetime

from app.core.constants import SILENCED_EXTERNAL_LOGGERS


class JsonFormatter(logging.Formatter):
    """Structured operational logger that excludes prompts, tokens, and student records."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "event": record.getMessage(),
        }
        for key in ("request_id", "method", "status", "duration_ms"):
            if hasattr(record, key):
                payload[key] = getattr(record, key)
        return json.dumps(payload)


def configure_logging(level: str) -> logging.Logger:
    logger = logging.getLogger("edupilot")
    logger.setLevel(level)
    logger.propagate = False
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonFormatter())
        logger.addHandler(handler)
    for external in SILENCED_EXTERNAL_LOGGERS:
        logging.getLogger(external).setLevel(logging.WARNING)
    return logger
