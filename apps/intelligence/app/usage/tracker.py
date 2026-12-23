"""Centralized creation, costing, persistence, metrics, and logging of usage records."""

from __future__ import annotations

import hashlib
import re

from app.observability.context import UsageContext, get_usage_context
from app.observability.logger import SafeLogger
from app.observability.metrics import UsageMetricsCollector
from app.usage.calculator import CostCalculator
from app.usage.collector import UsageCollector
from app.usage.pricing import ModelPricingRegistry
from app.usage.repository import InMemoryUsageRepository, UsageRepository
from app.usage.schemas import (
    UsageObservation,
    UsageRecord,
    sanitize_attribution_metadata,
)

_WORKFLOW_TOKEN_RE = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")


def _derive_feature(metadata: dict[str, str]) -> str | None:
    prompt_id = metadata.get("prompt_id")
    if prompt_id is None or "." not in prompt_id:
        return None
    prefix = prompt_id.split(".", 1)[0].strip().lower()
    if re.fullmatch(r"[a-z0-9][a-z0-9._-]{0,79}", prefix):
        return prefix
    return None


def _deduplication_key(
    *,
    request_id: str,
    operation: str,
    attempt: int,
    workflow_id: str | None,
    tool_call_cycle: int | None,
) -> str:
    parts = [
        request_id,
        operation,
        str(attempt),
        workflow_id if workflow_id else "-",
        str(tool_call_cycle) if tool_call_cycle is not None else "-",
    ]
    raw = "|".join(parts)
    if len(raw) <= 256:
        return raw
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


class UsageTracker:
    """Coordinates usage-record creation and safe recording across all features."""

    def __init__(
        self,
        *,
        pricing_registry: ModelPricingRegistry | None = None,
        repository: UsageRepository | None = None,
        metrics: UsageMetricsCollector | None = None,
        logger: SafeLogger | None = None,
        environment: str | None = None,
        collector: UsageCollector | None = None,
    ) -> None:
        self._pricing_registry = (
            pricing_registry if pricing_registry is not None else ModelPricingRegistry()
        )
        self._calculator = CostCalculator(self._pricing_registry)
        self._repository: UsageRepository = (
            repository if repository is not None else InMemoryUsageRepository()
        )
        self._metrics = metrics if metrics is not None else UsageMetricsCollector()
        self._logger = logger if logger is not None else SafeLogger()
        self._collector = collector if collector is not None else UsageCollector()
        self._environment = environment.lower() if environment else None

    @property
    def pricing_registry(self) -> ModelPricingRegistry:
        return self._pricing_registry

    @property
    def calculator(self) -> CostCalculator:
        return self._calculator

    @property
    def collector(self) -> UsageCollector:
        return self._collector

    @property
    def repository(self) -> UsageRepository:
        return self._repository

    @property
    def metrics(self) -> UsageMetricsCollector:
        return self._metrics

    @property
    def logger(self) -> SafeLogger:
        return self._logger

    def record(self, observation: UsageObservation) -> UsageRecord:
        """Create and persist one normalized usage record idempotently."""
        context: UsageContext = get_usage_context()
        metadata = sanitize_attribution_metadata(observation.metadata)
        feature = (
            observation.feature or context.feature or _derive_feature(metadata) or "unattributed"
        )
        module = observation.module or context.module or "intelligence"
        retry_count = (
            observation.retry_count if observation.retry_count > 0 else context.retry_count
        )
        attempt = observation.attempt if observation.attempt is not None else retry_count + 1
        workflow_id = observation.workflow_id or context.workflow_id
        if workflow_id is not None and not _WORKFLOW_TOKEN_RE.fullmatch(workflow_id):
            workflow_id = None
        tool_call_cycle = (
            observation.tool_call_cycle
            if observation.tool_call_cycle is not None
            else context.tool_call_cycle
        )

        collected = self._collector.collect(
            observation.usage,
            source=observation.usage_source,
        )
        cost = self._calculator.calculate(
            observation.provider,
            observation.model,
            collected.usage,
        )
        deduplication_key = _deduplication_key(
            request_id=observation.request_id,
            operation=observation.operation.value,
            attempt=attempt,
            workflow_id=workflow_id,
            tool_call_cycle=tool_call_cycle,
        )
        usage_record = UsageRecord(
            deduplication_key=deduplication_key,
            request_id=observation.request_id,
            provider=observation.provider,
            model=observation.model,
            feature=feature,
            module=module,
            environment=self._environment,
            operation=observation.operation,
            started_at=observation.started_at,
            completed_at=observation.completed_at,
            timestamp=observation.completed_at,
            provider_started_at=observation.provider_started_at,
            provider_completed_at=observation.provider_completed_at,
            first_token_at=observation.first_token_at,
            latency_ms=observation.latency_ms,
            provider_latency_ms=observation.provider_latency_ms,
            time_to_first_token_ms=observation.time_to_first_token_ms,
            usage=collected.usage,
            usage_source=collected.source,
            cost=cost,
            outcome=observation.outcome,
            error_category=observation.error_category,
            retry_count=retry_count,
            attempt=attempt,
            finish_reason=observation.finish_reason,
            streaming_status=observation.streaming_status,
            tool_call_count=observation.tool_call_count,
            workflow_id=workflow_id,
            tool_call_cycle=tool_call_cycle,
            metadata=metadata,
        )
        inserted = self._repository.record(usage_record)
        if inserted:
            self._metrics.record(usage_record)
            self._logger.log_usage_record(usage_record)
        return usage_record
