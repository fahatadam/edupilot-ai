"""Unit tests for normalized token usage, merging, and monitoring schemas."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace
from typing import Any

import pytest
from pydantic import ValidationError

from app.llm.contracts import TokenUsage, merge_cumulative_usage
from app.usage import (
    CostEstimate,
    CostUnavailableReason,
    ModelPricing,
    OperationType,
    PricingUnit,
    RequestOutcome,
    UsageCollector,
    UsageObservation,
    UsageRecord,
    UsageSource,
)
from app.usage.collector import normalize_usage_values


def _observation(**overrides: Any) -> UsageObservation:
    started = datetime(2026, 12, 22, 10, 0, 0, tzinfo=UTC)
    values: dict[str, Any] = {
        "request_id": "req_usage_test_1",
        "provider": "test-provider",
        "model": "test-model",
        "operation": OperationType.GENERATE,
        "started_at": started,
        "completed_at": started + timedelta(milliseconds=25),
        "latency_ms": 25.0,
    }
    values.update(overrides)
    return UsageObservation(**values)


def test_collector_normalizes_aliases_objects_and_preserves_missing_fields() -> None:
    collector = UsageCollector()

    collected = collector.collect(
        {
            "input_tokens": 1200,
            "output_tokens": 450,
            "total_tokens": 1650,
            "cached_input_tokens": 200,
            "thoughts_token_count": 30,
            "tool_use_prompt_token_count": 15,
        }
    )
    assert collected.source is UsageSource.PROVIDER_REPORTED
    assert collected.available is True
    assert collected.usage == TokenUsage(
        prompt_tokens=1200,
        completion_tokens=450,
        total_tokens=1650,
        cached_tokens=200,
        reasoning_tokens=30,
        tool_use_prompt_tokens=15,
    )

    partial = collector.collect({"prompt_token_count": 12})
    assert partial.usage is not None
    assert partial.usage.prompt_tokens == 12
    assert partial.usage.completion_tokens is None
    assert partial.usage.total_tokens is None
    assert partial.usage.cached_tokens is None

    object_usage = collector.collect(
        SimpleNamespace(
            prompt_token_count=40,
            candidates_token_count=10,
            total_token_count=50,
        )
    )
    assert object_usage.usage == TokenUsage(prompt_tokens=40, completion_tokens=10, total_tokens=50)

    normalized = collector.collect(TokenUsage(prompt_tokens=7, completion_tokens=3))
    assert normalized.usage == TokenUsage(prompt_tokens=7, completion_tokens=3)

    for empty in (None, {}, SimpleNamespace(prompt_token_count=None)):
        missing = collector.collect(empty)
        assert missing.usage is None
        assert missing.source is UsageSource.UNAVAILABLE


def test_collector_skips_invalid_alias_values_and_prefers_valid_alternatives() -> None:
    collected = UsageCollector().collect(
        {
            "prompt_tokens": None,
            "input_tokens": 15,
            "output_tokens": True,
            "candidates_token_count": 7,
            "total_tokens": -1,
            "cached_input_tokens": "40",
        }
    )
    assert collected.usage == TokenUsage(prompt_tokens=15, completion_tokens=7)


def test_collector_drops_contradictory_fields_without_fabricating_values() -> None:
    normalized = normalize_usage_values(
        prompt_tokens=10,
        completion_tokens=3,
        total_tokens=5,
        cached_tokens=11,
    )
    assert normalized == TokenUsage(prompt_tokens=10, completion_tokens=3)

    partial = normalize_usage_values(cached_tokens=4)
    assert partial == TokenUsage(cached_tokens=4)
    assert partial is not None and partial.prompt_tokens is None

    assert normalize_usage_values(prompt_tokens=-1, completion_tokens=True) is None


def test_collector_preserves_explicit_estimated_source() -> None:
    collected = UsageCollector().collect(
        TokenUsage(prompt_tokens=20),
        source=UsageSource.ESTIMATED,
    )
    assert collected.source is UsageSource.ESTIMATED
    assert collected.usage is not None


def test_merge_cumulative_usage_prefers_newer_values_without_summing() -> None:
    previous = TokenUsage(
        prompt_tokens=100,
        completion_tokens=10,
        total_tokens=110,
        cached_tokens=20,
        reasoning_tokens=5,
        tool_use_prompt_tokens=1,
    )

    # A partial newer snapshot replaces reported fields and drops a now-stale total.
    merged = merge_cumulative_usage(previous, TokenUsage(completion_tokens=30))
    assert merged == TokenUsage(
        prompt_tokens=100,
        completion_tokens=30,
        total_tokens=None,
        cached_tokens=20,
        reasoning_tokens=5,
        tool_use_prompt_tokens=1,
    )

    # A newer consistent total is retained without adding prior totals.
    merged_full = merge_cumulative_usage(
        previous,
        TokenUsage(prompt_tokens=100, completion_tokens=25, total_tokens=125),
    )
    assert merged_full is not None
    assert merged_full.total_tokens == 125
    assert merged_full.completion_tokens == 25

    assert merge_cumulative_usage(None, previous) == previous
    assert merge_cumulative_usage(previous, None) == previous
    assert merge_cumulative_usage(None, None) is None


def test_merge_cumulative_usage_drops_contradictory_cached_tokens() -> None:
    merged = merge_cumulative_usage(
        TokenUsage(prompt_tokens=100, cached_tokens=90),
        TokenUsage(prompt_tokens=80),
    )
    assert merged is not None
    assert merged.prompt_tokens == 80
    assert merged.cached_tokens is None


def test_usage_observation_validates_safe_fields_and_time_order() -> None:
    observation = _observation(feature="EduTutor", module=" Intelligence ")
    assert observation.feature == "edututor"
    assert observation.module == "intelligence"

    with pytest.raises(ValidationError, match="timezone-aware"):
        _observation(started_at=datetime(2026, 12, 22, 10, 0, 0))

    with pytest.raises(ValidationError, match="cannot be earlier"):
        _observation(
            started_at=datetime(2026, 12, 22, 10, 0, 1, tzinfo=UTC),
            completed_at=datetime(2026, 12, 22, 10, 0, 0, tzinfo=UTC),
        )

    with pytest.raises(ValidationError, match="lowercase slugs"):
        _observation(feature="bad feature!")

    with pytest.raises(ValidationError, match="workflow_id"):
        _observation(workflow_id="bad workflow!")

    with pytest.raises(ValidationError):
        _observation(metadata={"not_primitive": ["a"]})

    with pytest.raises(ValidationError, match="exceeds 256"):
        _observation(metadata={"prompt_id": "x" * 257})

    with pytest.raises(ValidationError):
        _observation(metadata={"api_key": "should-not-be-accepted"})


def _record(**overrides: Any) -> UsageRecord:
    started = datetime(2026, 12, 22, 10, 0, 0, tzinfo=UTC)
    values: dict[str, Any] = {
        "deduplication_key": "req_1|generate|1|-|-",
        "request_id": "req_1",
        "provider": "test-provider",
        "model": "test-model",
        "feature": "edututor",
        "operation": OperationType.GENERATE,
        "started_at": started,
        "completed_at": started + timedelta(milliseconds=10),
        "timestamp": started + timedelta(milliseconds=10),
        "latency_ms": 10.0,
        "cost": CostEstimate(
            available=False,
            complete=False,
            reason=CostUnavailableReason.UNKNOWN_MODEL_PRICING,
        ),
        "outcome": RequestOutcome.SUCCESS,
        "usage": TokenUsage(prompt_tokens=10, completion_tokens=5, total_tokens=15),
        "usage_source": UsageSource.PROVIDER_REPORTED,
    }
    values.update(overrides)
    return UsageRecord(**values)


def test_usage_record_invariants_and_computed_availability_flags() -> None:
    complete = _record()
    assert complete.usage_metadata_available is True
    assert complete.usage_complete is True
    assert complete.is_success is True

    partial = _record(
        usage=TokenUsage(prompt_tokens=10),
        usage_source=UsageSource.PROVIDER_REPORTED,
    )
    assert partial.usage_metadata_available is True
    assert partial.usage_complete is False

    unavailable = _record(usage=None, usage_source=UsageSource.UNAVAILABLE)
    assert unavailable.usage_metadata_available is False
    assert unavailable.usage_complete is False

    with pytest.raises(ValidationError, match="usage_source"):
        _record(usage=None, usage_source=UsageSource.PROVIDER_REPORTED)

    with pytest.raises(ValidationError, match="usage_source"):
        _record(usage=TokenUsage(prompt_tokens=1), usage_source=UsageSource.UNAVAILABLE)

    with pytest.raises(ValidationError, match="timezone-aware"):
        _record(timestamp=datetime(2026, 12, 22, 10, 0, 0))


def test_model_pricing_validation_and_defaults() -> None:
    pricing = ModelPricing(
        provider="test-provider",
        model="test-model-v1",
        currency="usd",
        input_price=Decimal("1.25"),
        output_price=Decimal("5.00"),
        effective_date="2026-01-01",
        version="2026-01",
    )
    assert pricing.currency == "USD"
    assert pricing.pricing_unit is PricingUnit.PER_MILLION_TOKENS
    assert pricing.input_price == Decimal("1.25")

    base: dict[str, Any] = {
        "provider": "test-provider",
        "model": "test-model-v1",
        "currency": "USD",
        "input_price": Decimal(1),
        "output_price": Decimal(2),
        "effective_date": "2026-01-01",
        "version": "v1",
    }
    invalid_variants = [
        {"input_price": Decimal("-0.01")},
        {"input_price": Decimal("NaN")},
        {"currency": "US"},
        {"provider": "Invalid Provider"},
        {"model": "bad model"},
        {"version": "bad version!"},
        {"unexpected": "field"},
    ]
    for variant in invalid_variants:
        with pytest.raises(ValidationError):
            ModelPricing(**{**base, **variant})
