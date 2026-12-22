"""Central observability facade coordinating usage tracking, metrics, and safe logs."""

from __future__ import annotations

import logging
from contextlib import AbstractContextManager, suppress

from app.observability.context import UsageContext, bind_usage_context
from app.observability.logger import SafeLogger
from app.observability.metrics import MonitoringSnapshot, UsageMetricsCollector
from app.usage.collector import CollectedUsage, UsageCollector
from app.usage.pricing import ModelPricingRegistry
from app.usage.repository import InMemoryUsageRepository, UsageRepository
from app.usage.schemas import RequestOutcome, UsageObservation, UsageRecord, UsageSource
from app.usage.tracker import UsageTracker


class ObservabilityManager:
    """Single entry point for usage recording, cost estimates, and monitoring metrics."""

    def __init__(
        self,
        *,
        pricing_registry: ModelPricingRegistry | None = None,
        repository: UsageRepository | None = None,
        metrics: UsageMetricsCollector | None = None,
        logger: SafeLogger | None = None,
        environment: str | None = None,
        enabled: bool = True,
    ) -> None:
        self._enabled = enabled
        self._pricing_registry = (
            pricing_registry if pricing_registry is not None else ModelPricingRegistry()
        )
        self._repository: UsageRepository = (
            repository if repository is not None else InMemoryUsageRepository()
        )
        self._metrics = metrics if metrics is not None else UsageMetricsCollector()
        self._logger = logger if logger is not None else SafeLogger()
        self._collector = UsageCollector()
        self._tracker = UsageTracker(
            pricing_registry=self._pricing_registry,
            repository=self._repository,
            metrics=self._metrics,
            logger=self._logger,
            environment=environment,
            collector=self._collector,
        )

    @property
    def enabled(self) -> bool:
        return self._enabled

    @property
    def tracker(self) -> UsageTracker:
        return self._tracker

    @property
    def pricing_registry(self) -> ModelPricingRegistry:
        return self._pricing_registry

    @property
    def repository(self) -> UsageRepository:
        return self._repository

    @property
    def metrics(self) -> UsageMetricsCollector:
        return self._metrics

    @property
    def logger(self) -> SafeLogger:
        return self._logger

    def usage_context(
        self,
        *,
        request_id: str | None = None,
        feature: str | None = None,
        module: str | None = None,
        retry_count: int | None = None,
        workflow_id: str | None = None,
        tool_call_cycle: int | None = None,
    ) -> AbstractContextManager[UsageContext]:
        """Bind trusted attribution context for the current async task."""
        return bind_usage_context(
            request_id=request_id,
            feature=feature,
            module=module,
            retry_count=retry_count,
            workflow_id=workflow_id,
            tool_call_cycle=tool_call_cycle,
        )

    def collect_usage(
        self,
        raw_usage: object,
        *,
        source: UsageSource | None = None,
    ) -> CollectedUsage:
        return self._collector.collect(raw_usage, source=source)

    def record_interaction(self, observation: UsageObservation) -> UsageRecord | None:
        """Record one model interaction, honoring the enabled flag."""
        if not self._enabled:
            return None
        return self._tracker.record(observation)

    def record_safely(self, observation: UsageObservation) -> UsageRecord | None:
        """Record without ever letting observability failures disrupt generation."""
        if not self._enabled:
            return None
        try:
            return self._tracker.record(observation)
        except Exception:  # noqa: BLE001 - monitoring must not mask model responses/errors.
            with suppress(Exception):
                self._logger.log_tracking_failure(observation.operation.value)
            return None

    def metrics_snapshot(self) -> MonitoringSnapshot:
        return self._metrics.snapshot()

    def list_records(
        self,
        *,
        limit: int | None = None,
        provider: str | None = None,
        model: str | None = None,
        feature: str | None = None,
        request_id: str | None = None,
        outcome: RequestOutcome | None = None,
    ) -> tuple[UsageRecord, ...]:
        return self._repository.list_records(
            limit=limit,
            provider=provider,
            model=model,
            feature=feature,
            request_id=request_id,
            outcome=outcome,
        )

    def clear(self) -> None:
        self._repository.clear()
        self._metrics.reset()

    def log_event(
        self,
        event: str,
        fields: dict[str, object] | None = None,
        *,
        level: int = logging.INFO,
    ) -> None:
        self._logger.log_event(event, fields, level=level)
