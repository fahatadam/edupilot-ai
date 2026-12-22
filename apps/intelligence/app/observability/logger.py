"""Privacy-safe structured logging for approved usage-monitoring metadata only."""

from __future__ import annotations

import logging
import math
import re
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from app.core.log_fields import ALLOWED_LOG_EXTRA_FIELDS
from app.core.logging import sanitize_log_event
from app.usage.schemas import RequestOutcome, UsageRecord

_EVENT_NAME_RE = re.compile(r"^[a-z][a-z0-9_]{0,63}$")
_WARNING_OUTCOMES = frozenset(
    {
        RequestOutcome.FAILED,
        RequestOutcome.TIMEOUT,
        RequestOutcome.RATE_LIMITED,
        RequestOutcome.QUOTA_EXCEEDED,
        RequestOutcome.PROVIDER_UNAVAILABLE,
    }
)


def _coerce_log_value(value: object) -> object:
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


class SafeLogger:
    """Serializes only allowlisted operational fields and redacts secrets."""

    def __init__(self, logger: logging.Logger | None = None) -> None:
        self._logger = logger if logger is not None else logging.getLogger("edupilot")

    @property
    def logger(self) -> logging.Logger:
        return self._logger

    def log_usage_record(self, record: UsageRecord) -> None:
        """Emit one structured usage event containing approved operational fields only."""
        usage = record.usage
        extras: dict[str, object] = {
            "request_id": record.request_id,
            "record_id": str(record.record_id),
            "provider": record.provider,
            "model": record.model,
            "feature": record.feature,
            "application_module": record.module,
            "environment": record.environment,
            "operation": record.operation.value,
            "outcome": record.outcome.value,
            "latency_ms": record.latency_ms,
            "provider_latency_ms": record.provider_latency_ms,
            "time_to_first_token_ms": record.time_to_first_token_ms,
            "input_tokens": usage.prompt_tokens if usage is not None else None,
            "output_tokens": usage.completion_tokens if usage is not None else None,
            "total_tokens": usage.total_tokens if usage is not None else None,
            "cached_input_tokens": usage.cached_tokens if usage is not None else None,
            "reasoning_tokens": usage.reasoning_tokens if usage is not None else None,
            "tool_use_prompt_tokens": (usage.tool_use_prompt_tokens if usage is not None else None),
            "usage_source": record.usage_source.value,
            "usage_metadata_available": record.usage_metadata_available,
            "usage_complete": record.usage_complete,
            "estimated_input_cost": record.cost.input_cost,
            "estimated_output_cost": record.cost.output_cost,
            "estimated_total_cost": record.cost.total_cost,
            "cost_currency": record.cost.currency,
            "cost_available": record.cost.available,
            "pricing_version": record.cost.pricing_version,
            "pricing_effective_date": record.cost.pricing_effective_date,
            "error_category": record.error_category,
            "retry_count": record.retry_count,
            "attempt": record.attempt,
            "finish_reason": record.finish_reason,
            "streaming_status": (
                record.streaming_status.value if record.streaming_status is not None else None
            ),
            "tool_call_count": record.tool_call_count,
            "workflow_id": record.workflow_id,
            "tool_call_cycle": record.tool_call_cycle,
            "timestamp": record.timestamp,
        }
        level = logging.WARNING if record.outcome in _WARNING_OUTCOMES else logging.INFO
        self.log_event("llm_usage", extras, level=level)

    def log_event(
        self,
        event: str,
        fields: dict[str, object] | None = None,
        *,
        level: int = logging.INFO,
    ) -> None:
        """Emit a structured event while dropping every non-allowlisted field."""
        safe_event = event if _EVENT_NAME_RE.fullmatch(event) else "log_event"
        extras: dict[str, object] = {}
        for key, value in (fields or {}).items():
            if key in ALLOWED_LOG_EXTRA_FIELDS:
                extras[key] = _coerce_log_value(value)
        self._logger.log(level, safe_event, extra=extras)

    def log_tracking_failure(self, operation: str) -> None:
        """Record an internal tracking failure without exception details or payloads."""
        self.log_event(
            "usage_tracking_failed",
            {
                "operation": operation,
                "error_category": "internal_error",
                "outcome": "failed",
            },
            level=logging.WARNING,
        )
