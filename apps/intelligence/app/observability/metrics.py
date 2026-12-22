"""In-process monitoring metrics foundation for future exporter integration."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from decimal import Decimal
from threading import RLock

from pydantic import BaseModel, ConfigDict, Field

from app.usage.schemas import RequestOutcome, UsageRecord

_FAILURE_OUTCOMES = frozenset(
    {
        RequestOutcome.FAILED,
        RequestOutcome.TIMEOUT,
        RequestOutcome.RATE_LIMITED,
        RequestOutcome.QUOTA_EXCEEDED,
        RequestOutcome.PROVIDER_UNAVAILABLE,
    }
)


class UsageAggregate(BaseModel):
    """Immutable metric aggregate for an overall or attributed slice of requests."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    request_count: int = Field(default=0, ge=0)
    success_count: int = Field(default=0, ge=0)
    failure_count: int = Field(default=0, ge=0)
    partial_success_count: int = Field(default=0, ge=0)
    cancelled_count: int = Field(default=0, ge=0)
    timeout_count: int = Field(default=0, ge=0)
    rate_limited_count: int = Field(default=0, ge=0)
    quota_exceeded_count: int = Field(default=0, ge=0)
    provider_unavailable_count: int = Field(default=0, ge=0)
    requests_with_usage: int = Field(default=0, ge=0)
    requests_without_usage: int = Field(default=0, ge=0)
    requests_with_cost: int = Field(default=0, ge=0)
    requests_without_cost: int = Field(default=0, ge=0)
    input_tokens: int = Field(default=0, ge=0)
    output_tokens: int = Field(default=0, ge=0)
    total_tokens: int = Field(default=0, ge=0)
    cached_input_tokens: int = Field(default=0, ge=0)
    reasoning_tokens: int = Field(default=0, ge=0)
    tool_use_prompt_tokens: int = Field(default=0, ge=0)
    estimated_total_cost: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    average_latency_ms: float | None = Field(default=None, ge=0.0, allow_inf_nan=False)
    average_time_to_first_token_ms: float | None = Field(
        default=None,
        ge=0.0,
        allow_inf_nan=False,
    )
    retry_total: int = Field(default=0, ge=0)


class MonitoringSnapshot(BaseModel):
    """Point-in-time snapshot suitable for a future metrics exporter or dashboard."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    generated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    overall: UsageAggregate
    by_provider: dict[str, UsageAggregate] = Field(default_factory=dict)
    by_model: dict[str, UsageAggregate] = Field(default_factory=dict)
    by_feature: dict[str, UsageAggregate] = Field(default_factory=dict)
    by_outcome: dict[str, int] = Field(default_factory=dict)
    error_categories: dict[str, int] = Field(default_factory=dict)


@dataclass
class _AggregateAccumulator:
    request_count: int = 0
    success_count: int = 0
    failure_count: int = 0
    partial_success_count: int = 0
    cancelled_count: int = 0
    timeout_count: int = 0
    rate_limited_count: int = 0
    quota_exceeded_count: int = 0
    provider_unavailable_count: int = 0
    requests_with_usage: int = 0
    requests_without_usage: int = 0
    requests_with_cost: int = 0
    requests_without_cost: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    total_tokens: int = 0
    cached_input_tokens: int = 0
    reasoning_tokens: int = 0
    tool_use_prompt_tokens: int = 0
    estimated_total_cost: Decimal | None = None
    total_latency_ms: float = 0.0
    total_time_to_first_token_ms: float = 0.0
    ttft_samples: int = 0
    retry_total: int = 0

    def add(self, record: UsageRecord) -> None:
        self.request_count += 1
        if record.outcome is RequestOutcome.SUCCESS:
            self.success_count += 1
        elif record.outcome is RequestOutcome.PARTIAL_SUCCESS:
            self.partial_success_count += 1
        elif record.outcome is RequestOutcome.CANCELLED:
            self.cancelled_count += 1
        elif record.outcome in _FAILURE_OUTCOMES:
            self.failure_count += 1
        if record.outcome is RequestOutcome.TIMEOUT:
            self.timeout_count += 1
        elif record.outcome is RequestOutcome.RATE_LIMITED:
            self.rate_limited_count += 1
        elif record.outcome is RequestOutcome.QUOTA_EXCEEDED:
            self.quota_exceeded_count += 1
        elif record.outcome is RequestOutcome.PROVIDER_UNAVAILABLE:
            self.provider_unavailable_count += 1

        if record.usage_metadata_available and record.usage is not None:
            self.requests_with_usage += 1
            self.input_tokens += record.usage.prompt_tokens or 0
            self.output_tokens += record.usage.completion_tokens or 0
            self.total_tokens += record.usage.total_tokens or 0
            self.cached_input_tokens += record.usage.cached_tokens or 0
            self.reasoning_tokens += record.usage.reasoning_tokens or 0
            self.tool_use_prompt_tokens += record.usage.tool_use_prompt_tokens or 0
        else:
            self.requests_without_usage += 1

        if record.cost.available and record.cost.total_cost is not None:
            self.requests_with_cost += 1
            self.estimated_total_cost = (
                record.cost.total_cost
                if self.estimated_total_cost is None
                else self.estimated_total_cost + record.cost.total_cost
            )
        else:
            self.requests_without_cost += 1

        self.total_latency_ms += record.latency_ms
        if record.time_to_first_token_ms is not None:
            self.total_time_to_first_token_ms += record.time_to_first_token_ms
            self.ttft_samples += 1
        self.retry_total += record.retry_count

    def snapshot(self) -> UsageAggregate:
        return UsageAggregate(
            request_count=self.request_count,
            success_count=self.success_count,
            failure_count=self.failure_count,
            partial_success_count=self.partial_success_count,
            cancelled_count=self.cancelled_count,
            timeout_count=self.timeout_count,
            rate_limited_count=self.rate_limited_count,
            quota_exceeded_count=self.quota_exceeded_count,
            provider_unavailable_count=self.provider_unavailable_count,
            requests_with_usage=self.requests_with_usage,
            requests_without_usage=self.requests_without_usage,
            requests_with_cost=self.requests_with_cost,
            requests_without_cost=self.requests_without_cost,
            input_tokens=self.input_tokens,
            output_tokens=self.output_tokens,
            total_tokens=self.total_tokens,
            cached_input_tokens=self.cached_input_tokens,
            reasoning_tokens=self.reasoning_tokens,
            tool_use_prompt_tokens=self.tool_use_prompt_tokens,
            estimated_total_cost=self.estimated_total_cost,
            average_latency_ms=(
                round(self.total_latency_ms / self.request_count, 2) if self.request_count else None
            ),
            average_time_to_first_token_ms=(
                round(self.total_time_to_first_token_ms / self.ttft_samples, 2)
                if self.ttft_samples
                else None
            ),
            retry_total=self.retry_total,
        )


class UsageMetricsCollector:
    """Thread-safe in-process aggregation of usage, cost, and performance metrics."""

    def __init__(self) -> None:
        self._lock = RLock()
        self._overall = _AggregateAccumulator()
        self._by_provider: dict[str, _AggregateAccumulator] = {}
        self._by_model: dict[str, _AggregateAccumulator] = {}
        self._by_feature: dict[str, _AggregateAccumulator] = {}
        self._by_outcome: dict[str, int] = {}
        self._error_categories: dict[str, int] = {}

    def record(self, usage_record: UsageRecord) -> None:
        with self._lock:
            self._overall.add(usage_record)
            self._bucket(self._by_provider, usage_record.provider).add(usage_record)
            model_key = f"{usage_record.provider}/{usage_record.model}"
            self._bucket(self._by_model, model_key).add(usage_record)
            self._bucket(self._by_feature, usage_record.feature).add(usage_record)
            outcome_key = usage_record.outcome.value
            self._by_outcome[outcome_key] = self._by_outcome.get(outcome_key, 0) + 1
            if usage_record.error_category is not None:
                category = usage_record.error_category
                self._error_categories[category] = self._error_categories.get(category, 0) + 1

    def snapshot(self) -> MonitoringSnapshot:
        with self._lock:
            return MonitoringSnapshot(
                overall=self._overall.snapshot(),
                by_provider={
                    key: value.snapshot() for key, value in sorted(self._by_provider.items())
                },
                by_model={key: value.snapshot() for key, value in sorted(self._by_model.items())},
                by_feature={
                    key: value.snapshot() for key, value in sorted(self._by_feature.items())
                },
                by_outcome=dict(sorted(self._by_outcome.items())),
                error_categories=dict(sorted(self._error_categories.items())),
            )

    def reset(self) -> None:
        with self._lock:
            self._overall = _AggregateAccumulator()
            self._by_provider.clear()
            self._by_model.clear()
            self._by_feature.clear()
            self._by_outcome.clear()
            self._error_categories.clear()

    @staticmethod
    def _bucket(
        buckets: dict[str, _AggregateAccumulator],
        key: str,
    ) -> _AggregateAccumulator:
        bucket = buckets.get(key)
        if bucket is None:
            bucket = _AggregateAccumulator()
            buckets[key] = bucket
        return bucket
