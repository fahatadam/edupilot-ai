"""Tests for usage deduplication, repository boundaries, metrics, and wiring."""

from __future__ import annotations

import json
import logging
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace
from typing import Any

import pytest

from app.core.config import Settings
from app.core.logging import JsonFormatter
from app.llm.contracts import TokenUsage
from app.observability import (
    ObservabilityManager,
    SafeLogger,
    UsageRecord,
    bind_usage_context,
    get_usage_context,
)
from app.observability.dependencies import build_observability_manager, get_observability_manager
from app.usage import (
    InMemoryUsageRepository,
    ModelPricing,
    ModelPricingRegistry,
    OperationType,
    RequestOutcome,
    UsageObservation,
    UsageSource,
    UsageTracker,
)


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


def _observation(**overrides: Any) -> UsageObservation:
    started = datetime(2026, 12, 22, 10, 0, 0, tzinfo=UTC)
    values: dict[str, Any] = {
        "request_id": "req_default",
        "provider": "provider-a",
        "model": "model-a",
        "operation": OperationType.GENERATE,
        "started_at": started,
        "completed_at": started + timedelta(milliseconds=100),
        "latency_ms": 100.0,
        "outcome": RequestOutcome.SUCCESS,
        "usage": TokenUsage(prompt_tokens=100, completion_tokens=50, total_tokens=150),
        "usage_source": UsageSource.PROVIDER_REPORTED,
    }
    values.update(overrides)
    return UsageObservation(**values)


def _capturing_logger(name: str) -> tuple[logging.Logger, list[logging.LogRecord]]:
    logger = logging.getLogger(name)
    logger.handlers.clear()
    logger.setLevel(logging.DEBUG)
    logger.propagate = False
    records: list[logging.LogRecord] = []

    class _Capture(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            records.append(record)

    logger.addHandler(_Capture())
    return logger, records


class _FailingRepository:
    def __init__(self, message: str = "secret failure details") -> None:
        self.message = message

    def record(self, usage_record: UsageRecord) -> bool:
        del usage_record
        raise RuntimeError(self.message)

    def list_records(self, **kwargs: Any) -> tuple[UsageRecord, ...]:
        del kwargs
        raise RuntimeError(self.message)

    def count(self) -> int:
        raise RuntimeError(self.message)

    def clear(self) -> None:
        raise RuntimeError(self.message)


def test_repository_deduplicates_filters_bounds_and_clears() -> None:
    repository = InMemoryUsageRepository(max_records=2)
    logger, _ = _capturing_logger("test.usage.repo")
    tracker = UsageTracker(repository=repository, logger=SafeLogger(logger))

    r1 = tracker.record(_observation(request_id="req_1", feature="edututor"))
    assert repository.record(r1) is False

    tracker.record(
        _observation(
            request_id="req_2",
            provider="provider-b",
            model="model-b",
            feature="quiz",
            outcome=RequestOutcome.TIMEOUT,
            error_category="timeout",
            usage=None,
            usage_source=UsageSource.UNAVAILABLE,
        )
    )
    # The third record evicts the oldest bounded entry.
    tracker.record(_observation(request_id="req_3", feature="edututor"))
    assert repository.count() == 2
    assert [record.request_id for record in repository.list_records()] == ["req_2", "req_3"]
    assert [record.request_id for record in repository.list_records(limit=1)] == ["req_3"]
    assert repository.list_records(limit=0) == ()
    assert [record.request_id for record in repository.list_records(provider="provider-a")] == [
        "req_3"
    ]
    assert [record.request_id for record in repository.list_records(model="model-b")] == ["req_2"]
    assert [record.request_id for record in repository.list_records(feature="quiz")] == ["req_2"]
    assert [record.request_id for record in repository.list_records(request_id="req_2")] == [
        "req_2"
    ]
    assert [
        record.request_id for record in repository.list_records(outcome=RequestOutcome.TIMEOUT)
    ] == ["req_2"]

    with pytest.raises(ValueError, match="negative"):
        repository.list_records(limit=-1)
    with pytest.raises(ValueError, match="max_records"):
        InMemoryUsageRepository(max_records=0)

    repository.clear()
    assert repository.count() == 0


def test_tracker_is_idempotent_across_duplicate_recording_events() -> None:
    logger, records = _capturing_logger("test.usage.dedup")
    tracker = UsageTracker(logger=SafeLogger(logger))
    observation = _observation(request_id="req_duplicate")

    first = tracker.record(observation)
    second = tracker.record(observation)

    assert first.deduplication_key == second.deduplication_key
    assert tracker.repository.count() == 1
    assert tracker.metrics.snapshot().overall.request_count == 1
    assert len(records) == 1


def test_tracker_deduplication_keeps_distinct_attempts_workflows_and_cycles() -> None:
    tracker = UsageTracker()
    observation = _observation(request_id="req_attempts")

    with bind_usage_context(retry_count=0, workflow_id="wf-1", tool_call_cycle=1):
        tracker.record(observation)
    with bind_usage_context(retry_count=1, workflow_id="wf-1", tool_call_cycle=1):
        tracker.record(observation)
    with bind_usage_context(retry_count=0, workflow_id="wf-1", tool_call_cycle=2):
        tracker.record(observation)

    recorded = tracker.repository.list_records()
    assert len(recorded) == 3
    assert {(item.attempt, item.tool_call_cycle) for item in recorded} == {(1, 1), (2, 1), (1, 2)}
    assert len({item.deduplication_key for item in recorded}) == 3
    assert all(item.workflow_id == "wf-1" for item in recorded)


def test_tracker_attribution_precedence_and_metadata_allowlist() -> None:
    tracker = UsageTracker(environment="Test")
    observation = _observation(
        request_id="req_attr",
        metadata={
            "prompt_id": "edututor.concept_explanation",
            "prompt_version": "1.2.0",
            "prompt_category": "tutoring",
            "message": "private student question",
            "student_id": "20000000-0000-4000-8000-000000000001",
            "tool_arguments": "private tool payload",
            "prompt_note": "Bearer secret-token-value",
        },
    )

    derived = tracker.record(observation)
    assert derived.feature == "edututor"
    assert derived.module == "intelligence"
    assert derived.environment == "test"
    assert derived.metadata == {
        "prompt_id": "edututor.concept_explanation",
        "prompt_version": "1.2.0",
        "prompt_category": "tutoring",
    }

    with bind_usage_context(
        request_id="req_context",
        feature="quiz",
        module="academy",
        workflow_id="wf-attr",
        retry_count=2,
        tool_call_cycle=3,
    ):
        attributed = tracker.record(_observation(request_id="req_attr_2"))
        explicit = tracker.record(_observation(request_id="req_attr_3", feature="edututor"))

    assert attributed.feature == "quiz"
    assert attributed.module == "academy"
    assert attributed.workflow_id == "wf-attr"
    assert attributed.retry_count == 2
    assert attributed.attempt == 3
    assert attributed.tool_call_cycle == 3
    assert explicit.feature == "edututor"

    default = tracker.record(_observation(request_id="req_attr_4"))
    assert default.feature == "unattributed"
    assert default.module == "intelligence"


def test_tracker_retry_and_observation_override_accounting() -> None:
    tracker = UsageTracker()
    with bind_usage_context(request_id="req_retry", retry_count=2):
        context_retry = tracker.record(_observation(request_id="req_retry"))
        explicit_retry = tracker.record(
            _observation(request_id="req_retry", retry_count=1, feature="edututor")
        )
    assert context_retry.retry_count == 2
    assert context_retry.attempt == 3
    assert explicit_retry.retry_count == 1
    assert explicit_retry.attempt == 2
    assert get_usage_context().request_id is None


def test_bind_usage_context_validates_trusted_attribution_fields() -> None:
    with pytest.raises(ValueError, match="feature"), bind_usage_context(feature="Bad Feature!"):
        pass
    with (
        pytest.raises(ValueError, match="request_id"),
        bind_usage_context(request_id="bad request id"),
    ):
        pass
    with (
        pytest.raises(ValueError, match="workflow_id"),
        bind_usage_context(workflow_id="bad workflow id"),
    ):
        pass
    with pytest.raises(ValueError, match="retry_count"), bind_usage_context(retry_count=-1):
        pass
    with pytest.raises(ValueError, match="tool_call_cycle"), bind_usage_context(tool_call_cycle=0):
        pass


def test_observability_manager_disabled_and_failure_isolation() -> None:
    disabled = ObservabilityManager(enabled=False)
    assert disabled.record_interaction(_observation()) is None
    assert disabled.record_safely(_observation()) is None
    assert disabled.repository.count() == 0
    assert disabled.metrics_snapshot().overall.request_count == 0

    logger, records = _capturing_logger("test.usage.failure")
    failing = ObservabilityManager(
        repository=_FailingRepository("API key sk-secret and student message"),
        logger=SafeLogger(logger),
    )
    assert failing.record_safely(_observation(request_id="req_fail")) is None
    assert len(records) == 1
    assert records[0].getMessage() == "usage_tracking_failed"
    rendered = JsonFormatter().format(records[0])
    assert "sk-secret" not in rendered
    assert "student message" not in rendered
    payload = json.loads(rendered)
    assert payload["operation"] == "generate"
    assert payload["error_category"] == "internal_error"
    assert payload["outcome"] == "failed"


def test_observability_manager_clear_resets_repository_and_metrics() -> None:
    manager = ObservabilityManager(pricing_registry=_pricing_registry())
    manager.record_interaction(_observation())
    assert manager.repository.count() == 1
    assert manager.metrics_snapshot().overall.request_count == 1
    manager.clear()
    assert manager.repository.count() == 0
    assert manager.metrics_snapshot().overall.request_count == 0


def test_metrics_aggregate_usage_cost_performance_and_attribution() -> None:
    logger, _ = _capturing_logger("test.usage.metrics")
    manager = ObservabilityManager(
        pricing_registry=_pricing_registry(),
        logger=SafeLogger(logger),
        environment="test",
    )
    started = datetime(2026, 12, 22, 10, 0, 0, tzinfo=UTC)
    base = started + timedelta(milliseconds=500)

    manager.record_interaction(
        _observation(
            request_id="req_metrics_1",
            feature="edututor",
            started_at=started,
            completed_at=base,
            latency_ms=1000.0,
            time_to_first_token_ms=100.0,
            usage=TokenUsage(prompt_tokens=100, completion_tokens=50, total_tokens=150),
        )
    )
    manager.record_interaction(
        _observation(
            request_id="req_metrics_2",
            feature="edututor",
            started_at=started,
            completed_at=base,
            latency_ms=2000.0,
            outcome=RequestOutcome.TIMEOUT,
            error_category="timeout",
            retry_count=1,
            usage=None,
            usage_source=UsageSource.UNAVAILABLE,
        )
    )
    manager.record_interaction(
        _observation(
            request_id="req_metrics_3",
            provider="provider-b",
            model="model-b",
            feature="quiz",
            started_at=started,
            completed_at=base,
            latency_ms=3000.0,
            time_to_first_token_ms=200.0,
            usage=TokenUsage(prompt_tokens=200, completion_tokens=100, total_tokens=300),
        )
    )

    snapshot = manager.metrics_snapshot()
    overall = snapshot.overall
    assert overall.request_count == 3
    assert overall.success_count == 2
    assert overall.failure_count == 1
    assert overall.timeout_count == 1
    assert overall.requests_with_usage == 2
    assert overall.requests_without_usage == 1
    assert overall.requests_with_cost == 1
    assert overall.requests_without_cost == 2
    assert overall.input_tokens == 300
    assert overall.output_tokens == 150
    assert overall.total_tokens == 450
    assert overall.estimated_total_cost == Decimal("0.0002")
    assert overall.average_latency_ms == 2000.0
    assert overall.average_time_to_first_token_ms == 150.0
    assert overall.retry_total == 1

    assert snapshot.by_provider["provider-a"].request_count == 2
    assert snapshot.by_provider["provider-b"].request_count == 1
    assert snapshot.by_model["provider-a/model-a"].request_count == 2
    assert snapshot.by_model["provider-b/model-b"].request_count == 1
    assert snapshot.by_feature["edututor"].request_count == 2
    assert snapshot.by_feature["quiz"].requests_without_cost == 1
    assert snapshot.by_outcome == {"success": 2, "timeout": 1}
    assert snapshot.error_categories == {"timeout": 1}


def test_build_observability_manager_from_settings() -> None:
    pricing_json = json.dumps(
        [
            {
                "provider": "provider-a",
                "model": "model-a",
                "currency": "USD",
                "input_price": "1.00",
                "output_price": "2.00",
                "effective_date": "2026-01-01",
                "version": "test-v1",
            }
        ]
    )
    settings = Settings(
        _env_file=None,
        app_env="test",
        usage_tracking_enabled=True,
        usage_in_memory_max_records=5,
        model_pricing_json=pricing_json,
    )
    manager = build_observability_manager(settings)
    assert manager.enabled is True
    assert manager.repository.max_records == 5
    assert len(manager.pricing_registry) == 1

    disabled = build_observability_manager(
        Settings(_env_file=None, app_env="test", usage_tracking_enabled=False)
    )
    assert disabled.enabled is False

    invalid = Settings(
        _env_file=None,
        app_env="test",
        model_pricing_json="[{not-json-secret-value",
    )
    with pytest.raises(RuntimeError, match="MODEL_PRICING_JSON") as error:
        build_observability_manager(invalid)
    assert "not-json-secret-value" not in str(error.value)


def test_get_observability_manager_uses_app_state_or_disabled_fallback() -> None:
    request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace()))
    fallback = get_observability_manager(request)  # type: ignore[arg-type]
    assert fallback.enabled is False

    manager = ObservabilityManager()
    request.app.state.observability_manager = manager
    assert get_observability_manager(request) is manager  # type: ignore[arg-type]
