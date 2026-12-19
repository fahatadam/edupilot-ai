import logging
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from app.core.constants import SILENCED_EXTERNAL_LOGGERS
from app.core.logging import JsonFormatter, TextFormatter, configure_logging, sanitize_log_event

SERVICE_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = SERVICE_ROOT.parents[1]

_REAL_SECRET_PATTERNS = (
    re.compile(r"sk-[A-Za-z0-9]{20,}"),
    re.compile(r"AIza[0-9A-Za-z\-_]{35}"),
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
)


def test_source_files_contain_no_embedded_real_credentials() -> None:
    for path in (SERVICE_ROOT / "app").rglob("*.py"):
        content = path.read_text(encoding="utf-8")
        for pattern in _REAL_SECRET_PATTERNS:
            assert pattern.search(content) is None, f"Potential secret pattern in {path}"


def test_bearer_tokens_are_redacted_in_log_formatters() -> None:
    raw = "Failed call with Authorization: Bearer super-secret-token-value"
    assert "super-secret-token-value" not in sanitize_log_event(raw)

    record = logging.LogRecord(
        name="edupilot",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg=raw,
        args=(),
        exc_info=None,
    )
    for formatter in (JsonFormatter(), TextFormatter()):
        rendered = formatter.format(record)
        assert "super-secret-token-value" not in rendered
        assert "[REDACTED]" in rendered


def test_debug_logging_keeps_external_http_and_sdk_loggers_clamped() -> None:
    configure_logging("DEBUG", "json")
    for logger_name in SILENCED_EXTERNAL_LOGGERS:
        assert logging.getLogger(logger_name).level >= logging.WARNING


@pytest.mark.skipif(shutil.which("git") is None, reason="git executable unavailable")
def test_gitignore_excludes_secret_files_and_tracks_env_example() -> None:
    ignored_paths = [
        "apps/intelligence/.env",
        "apps/intelligence/.env.local",
        "apps/intelligence/.env.production",
        "apps/intelligence/private.key",
        "apps/intelligence/cert.pem",
        "apps/intelligence/secrets/api-key.txt",
    ]
    for relative in ignored_paths:
        result = subprocess.run(
            ["git", "check-ignore", "-q", relative],
            cwd=REPO_ROOT,
            check=False,
        )
        assert result.returncode == 0, f"Expected {relative} to be ignored by Git"

    tracked_example = subprocess.run(
        ["git", "check-ignore", "-q", "apps/intelligence/.env.example"],
        cwd=REPO_ROOT,
        check=False,
    )
    assert tracked_example.returncode != 0, "apps/intelligence/.env.example must NOT be ignored"
