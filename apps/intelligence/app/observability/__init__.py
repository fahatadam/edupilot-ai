"""AI observability foundation: usage, cost, performance metrics, and safe logs."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from app.observability.collector import CollectedUsage, UsageCollector
from app.observability.context import UsageContext, bind_usage_context, get_usage_context
from app.observability.logger import SafeLogger
from app.observability.metrics import (
    MonitoringSnapshot,
    UsageAggregate,
    UsageMetricsCollector,
)
from app.observability.schemas import (
    CostEstimate,
    CostUnavailableReason,
    ModelPricing,
    OperationType,
    PricingUnit,
    RequestOutcome,
    StreamingStatus,
    UsageObservation,
    UsageRecord,
    UsageSource,
)

if TYPE_CHECKING:
    from app.observability.manager import ObservabilityManager

__all__ = [
    "CollectedUsage",
    "CostEstimate",
    "CostUnavailableReason",
    "ModelPricing",
    "MonitoringSnapshot",
    "ObservabilityManager",
    "OperationType",
    "PricingUnit",
    "RequestOutcome",
    "SafeLogger",
    "StreamingStatus",
    "UsageAggregate",
    "UsageCollector",
    "UsageContext",
    "UsageMetricsCollector",
    "UsageObservation",
    "UsageRecord",
    "UsageSource",
    "bind_usage_context",
    "get_usage_context",
]


def __getattr__(name: str) -> Any:
    if name == "ObservabilityManager":
        from app.observability.manager import ObservabilityManager

        return ObservabilityManager
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
