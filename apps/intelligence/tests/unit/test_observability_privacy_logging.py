"""Privacy and structured-logging tests for usage monitoring metadata."""

from __future__ import annotations

import json
import logging
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from app.core.log_fields import ALLOWED_LOG_EXTRA_FIELDS
from app.core.logging import JsonFormatter, TextFormatter, sanitize_log_event
from app.llm.contracts import TokenUsage
from app.observability import (
    ObservabilityManager,
    SafeLogger,
    UsageObservation,
    UsageRecord,
)
from app.usage import (
    InMemoryUsageRepository,
    ModelPricing,
    ModelPricingRegistry,
    OperationType,
    RequestOutcome,
    UsageSource,
    UsageTracker,
)

FAKE_API_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"
PRIVATE_STUDENT_MESSAGE = "My private student question about anxiety and grades"
PRIVATE_SYSTEM_PROMPT = "CONFIDENTIAL SYSTEM INSTRUCTIONS"
PRIVATE_RESPONSE = "Private generated model response"
PRIVATE_TOOL_ARGS = "private tool arguments payload"
STUDENT_ID = "20000000-0000-4000-8000-000000000001"


class _Capture(logging.Handler):
    def __init__(self) -> None:
        super().__init__()
        self.records: list[logging.LogRecord] = []

    def emit(self, record: logging.LogRecord) -> None:
        self.records.append(record)


def _logger(name: str) -> tuple[logging.Logger, list[logging.LogRecord]]:
    logger = logging.getLogger(name)
    handler = _Capture()
    logger.handlers = [handler]
    logger.setLevel(logging.DEBUG)
    logger.propagate = False
    return logger, handler.records


def _observation(**overrides: Any) -> UsageObservation:
    started = datetime(2026, 12, 22, 10, 0, 0, tzinfo=UTC)
    values: dict[str, Any] = {
        "request_id": "req_privacy_1",
        "provider": "provider-a",
        "model": "model-a",
        "operation": OperationType.GENERATE,
        "started_at": started,
        "completed_at": started,
        "latency_ms": 50.0,
        "outcome": RequestOutcome.SUCCESS,
        "usage": TokenUsage(prompt_tokens=10, completion_tokens=5, total_tokens=15),
        "usage_source": UsageSource.PROVIDER_REPORTED,
        "feature": "edututor",
        "metadata": {
            "prompt_id": "edututor.concept_explanation",
            "prompt_version": "1.0.0",
            "prompt_category": "tutoring",
            "message": PRIVATE_STUDENT_MESSAGE,
            "system_prompt": PRIVATE_SYSTEM_PROMPT,
            "response": PRIVATE_RESPONSE,
            "tool_arguments": PRIVATE_TOOL_ARGS,
            "student_id": STUDENT_ID,
        },
    }
    values.update(overrides)
    return UsageObservation(**values)


def _pricing_registry() -> ModelPricingRegistry:
    return ModelPricingRegistry(
        [
            ModelPricing(
                provider="provider-a",
                model="model-a",
                currency="USD",
                input_price=Decimal("1.00"),
                output_price=Decimal("2.00"),
                effective_date=date(2026, 1, 1),
                version="test-v1",
            )
        ]
    )


def test_log_formatters_allowlist_only_approved_fields() -> None:
    record = logging.LogRecord(
        name="edupilot",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg=f"Failed with Authorization: Bearer {FAKE_API_KEY}",
        args=(),
        exc_info=None,
    )
    record.request_id = "req-123"
    record.provider = "gemini"
    record.model = "test-model"
    record.student_message = PRIVATE_STUDENT_MESSAGE
    record.system_prompt = PRIVATE_SYSTEM_PROMPT
    record.response = PRIVATE_RESPONSE
    record.tool_arguments = PRIVATE_TOOL_ARGS
    record.api_key = FAKE_API_KEY

    rendered_json = JsonFormatter().format(record)
    payload = json.loads(rendered_json)
    assert set(payload) <= {"timestamp", "level", "event", *ALLOWED_LOG_EXTRA_FIELDS}
    assert payload["request_id"] == "req-123"
    assert payload["provider"] == "gemini"
    assert payload["model"] == "test-model"
    for forbidden_key in (
        "student_message",
        "system_prompt",
        "response",
        "tool_arguments",
        "api_key",
    ):
        assert forbidden_key not in payload

    rendered_text = TextFormatter().format(record)
    for private_value in (
        PRIVATE_STUDENT_MESSAGE,
        PRIVATE_SYSTEM_PROMPT,
        PRIVATE_RESPONSE,
        PRIVATE_TOOL_ARGS,
        FAKE_API_KEY,
    ):
        assert private_value not in rendered_json
        assert private_value not in rendered_text
    assert "[REDACTED]" in rendered_json


def test_sanitize_log_event_redacts_credentials_and_preserves_safe_text() -> None:
    cases = [
        ("Bearer abc.def.ghi", "abc.def.ghi"),
        ("Authorization: Basic dXNlcjpwYXNz", "dXNlcjpwYXNz"),
        (f"api_key={FAKE_API_KEY}", FAKE_API_KEY),
        (f"key leak {FAKE_API_KEY}", FAKE_API_KEY),
        ("sk-FakeOnlyForUnitTestingNotARealKey", "sk-FakeOnlyForUnitTestingNotARealKey"),
        ("password: hunter2-secret", "hunter2-secret"),
        ("access_token=token-value-123", "token-value-123"),
    ]
    for raw, secret in cases:
        sanitized = sanitize_log_event(raw)
        assert secret not in sanitized
        assert "[REDACTED]" in sanitized
    assert sanitize_log_event("provider=gemini status=ok") == "provider=gemini status=ok"


def test_json_formatter_serializes_decimal_dates_uuids_and_filters_objects() -> None:
    record = logging.LogRecord(
        name="edupilot",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="usage_event",
        args=(),
        exc_info=None,
    )
    record.request_id = UUID("11111111-1111-4111-8111-111111111111")
    record.estimated_total_cost = Decimal("0.000300")
    record.timestamp = datetime(2026, 12, 22, 10, 0, 0, tzinfo=UTC)
    record.latency_ms = float("nan")
    record.provider = object()

    payload = json.loads(JsonFormatter().format(record))
    assert payload["request_id"] == "11111111-1111-4111-8111-111111111111"
    assert payload["estimated_total_cost"] == "0.000300"
    assert payload["timestamp"] == "2026-12-22T10:00:00+00:00"
    assert payload["latency_ms"] == "[FILTERED]"
    assert payload["provider"] == "[FILTERED]"


def test_safe_logger_emits_only_allowlisted_usage_metadata() -> None:
    logger, captured = _logger("test.privacy.safe_logger")
    manager = ObservabilityManager(
        pricing_registry=_pricing_registry(),
        repository=InMemoryUsageRepository(),
        logger=SafeLogger(logger),
        environment="test",
    )
    manager.record_interaction(_observation())
    assert len(captured) == 1
    log_record = captured[0]
    payload = json.loads(JsonFormatter().format(log_record))
    assert set(payload) <= {"timestamp", "level", "event", *ALLOWED_LOG_EXTRA_FIELDS}
    assert payload["event"] == "llm_usage"
    assert payload["provider"] == "provider-a"
    assert payload["feature"] == "edututor"
    assert payload["application_module"] == "intelligence"
    assert "module" not in payload
    assert payload["input_tokens"] == 10
    assert payload["output_tokens"] == 5
    assert payload["cost_available"] is True

    for forbidden_attr in (
        "student_message",
        "system_prompt",
        "response",
        "tool_arguments",
        "student_id",
        "api_key",
        "metadata",
    ):
        assert forbidden_attr not in log_record.__dict__
    for private_value in (
        PRIVATE_STUDENT_MESSAGE,
        PRIVATE_SYSTEM_PROMPT,
        PRIVATE_RESPONSE,
        PRIVATE_TOOL_ARGS,
        STUDENT_ID,
    ):
        assert private_value not in json.dumps(payload)


def test_safe_logger_drops_unknown_fields_redacts_values_and_sets_levels() -> None:
    logger, captured = _logger("test.privacy.levels")
    safe_logger = SafeLogger(logger)
    safe_logger.log_event(
        "custom_event",
        {
            "message": PRIVATE_STUDENT_MESSAGE,
            "prompt": PRIVATE_SYSTEM_PROMPT,
            "tool_arguments": PRIVATE_TOOL_ARGS,
            "provider": "gemini",
            "latency_ms": float("nan"),
            "finish_reason": "Bearer super-secret-token-value",
        },
    )
    assert captured[-1].latency_ms == "[FILTERED]"
    payload = json.loads(JsonFormatter().format(captured[-1]))
    assert payload["provider"] == "gemini"
    assert "[REDACTED]" in payload["finish_reason"]
    assert "super-secret-token-value" not in payload["finish_reason"]
    assert payload["event"] == "custom_event"
    for forbidden_key in ("message", "prompt", "tool_arguments"):
        assert forbidden_key not in payload
    assert "super-secret-token-value" not in json.dumps(payload)

    manager = ObservabilityManager(
        pricing_registry=_pricing_registry(),
        repository=InMemoryUsageRepository(),
        logger=SafeLogger(logger),
    )
    manager.record_interaction(_observation(request_id="req_success"))
    manager.record_interaction(
        _observation(
            request_id="req_timeout",
            outcome=RequestOutcome.TIMEOUT,
            error_category="timeout",
        )
    )
    assert captured[-2].levelno == logging.INFO
    assert captured[-1].levelno == logging.WARNING


def test_usage_records_never_store_student_content_or_identity() -> None:
    logger, _ = _logger("test.privacy.records")
    tracker = UsageTracker(
        pricing_registry=_pricing_registry(),
        logger=SafeLogger(logger),
    )
    record = tracker.record(_observation())
    serialized = record.model_dump_json()
    for private_value in (
        PRIVATE_STUDENT_MESSAGE,
        PRIVATE_SYSTEM_PROMPT,
        PRIVATE_RESPONSE,
        PRIVATE_TOOL_ARGS,
        STUDENT_ID,
        FAKE_API_KEY,
    ):
        assert private_value not in serialized
    for forbidden_field in (
        "prompt",
        "message",
        "content",
        "response",
        "system_instruction",
        "tool_arguments",
        "student_id",
        "api_key",
    ):
        assert forbidden_field not in UsageRecord.model_fields
    assert record.metadata == {
        "prompt_id": "edututor.concept_explanation",
        "prompt_version": "1.0.0",
        "prompt_category": "tutoring",
    }
