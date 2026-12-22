"""Settings-driven construction and FastAPI access for observability services."""

from __future__ import annotations

from fastapi import Request

from app.core.config import Settings
from app.observability.manager import ObservabilityManager
from app.usage.exceptions import PricingConfigurationError
from app.usage.pricing import ModelPricingRegistry
from app.usage.repository import InMemoryUsageRepository


def build_observability_manager(settings: Settings) -> ObservabilityManager:
    """Build the centralized observability manager from validated settings."""
    try:
        pricing_registry = ModelPricingRegistry.from_json(settings.model_pricing_json)
    except PricingConfigurationError:
        raise RuntimeError(
            "Invalid model pricing configuration. Check MODEL_PRICING_JSON."
        ) from None
    return ObservabilityManager(
        pricing_registry=pricing_registry,
        repository=InMemoryUsageRepository(
            max_records=settings.usage_in_memory_max_records,
        ),
        environment=settings.app_env,
        enabled=settings.usage_tracking_enabled,
    )


def get_observability_manager(request: Request) -> ObservabilityManager:
    """FastAPI dependency returning the lifespan-managed observability manager."""
    manager = getattr(request.app.state, "observability_manager", None)
    if isinstance(manager, ObservabilityManager):
        return manager
    return ObservabilityManager(enabled=False)
