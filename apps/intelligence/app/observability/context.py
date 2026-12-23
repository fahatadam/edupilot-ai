"""Trusted request-attribution context propagated without student input."""

from __future__ import annotations

import re
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass

_FEATURE_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,79}$")
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")


@dataclass(frozen=True)
class UsageContext:
    """Trusted operational attribution attached to model interactions in this task."""

    request_id: str | None = None
    feature: str | None = None
    module: str | None = None
    retry_count: int = 0
    workflow_id: str | None = None
    tool_call_cycle: int | None = None


_EMPTY_CONTEXT = UsageContext()

_CURRENT_CONTEXT: ContextVar[UsageContext] = ContextVar(
    "edupilot_usage_context",
    default=_EMPTY_CONTEXT,
)


def _clean_slug(value: str | None, *, field_name: str) -> str | None:
    if value is None:
        return None
    cleaned = value.strip().lower()
    if not _FEATURE_RE.fullmatch(cleaned):
        raise ValueError(f"{field_name} must be a safe lowercase slug.")
    return cleaned


def _clean_workflow_id(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned or len(cleaned) > 128 or not re.fullmatch(r"[A-Za-z0-9._:-]+", cleaned):
        raise ValueError("workflow_id must be a safe 1-128 character identifier.")
    return cleaned


def _clean_request_id(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not _REQUEST_ID_RE.fullmatch(cleaned):
        raise ValueError("request_id must be a safe 1-128 character identifier.")
    return cleaned


def get_usage_context() -> UsageContext:
    """Return the active trusted usage context for the current async task."""
    return _CURRENT_CONTEXT.get()


@contextmanager
def bind_usage_context(
    *,
    request_id: str | None = None,
    feature: str | None = None,
    module: str | None = None,
    retry_count: int | None = None,
    workflow_id: str | None = None,
    tool_call_cycle: int | None = None,
) -> Iterator[UsageContext]:
    """Bind trusted attribution fields for nested model interactions."""
    current = get_usage_context()
    active_retry_count = retry_count if retry_count is not None else current.retry_count
    if active_retry_count < 0 or active_retry_count > 100:
        raise ValueError("retry_count must be between 0 and 100.")
    if tool_call_cycle is not None and (tool_call_cycle < 1 or tool_call_cycle > 1_000):
        raise ValueError("tool_call_cycle must be between 1 and 1000.")
    merged = UsageContext(
        request_id=(
            _clean_request_id(request_id) if request_id is not None else current.request_id
        ),
        feature=_clean_slug(
            feature if feature is not None else current.feature,
            field_name="feature",
        ),
        module=_clean_slug(
            module if module is not None else current.module,
            field_name="module",
        ),
        retry_count=active_retry_count,
        workflow_id=(
            _clean_workflow_id(workflow_id) if workflow_id is not None else current.workflow_id
        ),
        tool_call_cycle=(
            tool_call_cycle if tool_call_cycle is not None else current.tool_call_cycle
        ),
    )
    token = _CURRENT_CONTEXT.set(merged)
    try:
        yield merged
    finally:
        _CURRENT_CONTEXT.reset(token)
