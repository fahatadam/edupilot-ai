from __future__ import annotations

import asyncio
import time
import uuid
from collections.abc import Callable
from contextlib import suppress
from datetime import UTC, datetime

from app.agents.orchestrator import AgentOrchestrator
from app.core.exceptions import ProviderNotConfigured, ProviderUnavailable
from app.llm.contracts import (
    TokenUsage,
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
)
from app.observability.context import get_usage_context
from app.observability.manager import ObservabilityManager
from app.providers.base import ModelProvider
from app.schemas.requests import AgentRequest
from app.schemas.responses import AgentResponse
from app.services.context_service import build_user_envelope
from app.usage.schemas import OperationType, RequestOutcome, UsageObservation, UsageSource


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _elapsed_ms(started_monotonic: float) -> float:
    return round(max(0.0, (time.perf_counter() - started_monotonic) * 1000.0), 2)


def _safe_provider_id(value: object) -> str:
    if isinstance(value, str) and value.strip():
        try:
            return validate_provider_identifier(value)
        except ValueError:
            pass
    return "unknown"


def _safe_model_id(value: object) -> str:
    if isinstance(value, str) and value.strip():
        try:
            return validate_model_identifier(value)
        except ValueError:
            pass
    return "unknown"


def _usage_request_id() -> str:
    candidate = get_usage_context().request_id
    if candidate is not None:
        try:
            return validate_request_identifier(candidate)
        except ValueError:
            pass
    return f"req_{uuid.uuid4().hex}"


class IntelligenceService:
    """Coordinates context packaging and agent orchestration for an authorized request."""

    def __init__(
        self,
        provider: ModelProvider | Callable[[], ModelProvider],
        *,
        observability: ObservabilityManager | None = None,
    ) -> None:
        self._provider = provider
        self._observability = observability if observability is not None else ObservabilityManager()

    @property
    def observability(self) -> ObservabilityManager:
        return self._observability

    async def respond(self, request: AgentRequest) -> AgentResponse:
        started_at = _utcnow()
        started_monotonic = time.perf_counter()
        request_id = _usage_request_id()
        provider_name = "unknown"
        model_name = "unknown"
        provider_started_at: datetime | None = None
        provider_completed_at: datetime | None = None
        provider_started_monotonic: float | None = None
        provider_latency_ms: float | None = None
        outcome = RequestOutcome.FAILED
        error_category: str | None = None
        usage: TokenUsage | None = None
        usage_source = UsageSource.UNAVAILABLE

        try:
            # Resolve provider lazily so request validation (422) runs before provider checks (503).
            provider = self._provider() if callable(self._provider) else self._provider
            provider_name = _safe_provider_id(getattr(provider, "provider_id", None))
            model_name = _safe_model_id(getattr(provider, "model", None))
            orchestrator = AgentOrchestrator(provider)
            envelope = build_user_envelope(request)
            provider_started_at = _utcnow()
            provider_started_monotonic = time.perf_counter()
            response, raw_usage = await orchestrator.execute_with_usage(
                agent_id=request.agent,
                user_envelope=envelope,
                history=request.history,
            )
            provider_latency_ms = _elapsed_ms(provider_started_monotonic)
            provider_completed_at = _utcnow()
            provider_name = _safe_provider_id(response.provider)
            model_name = _safe_model_id(response.model)
            collected = self._observability.collect_usage(raw_usage)
            usage = collected.usage
            usage_source = collected.source
            outcome = RequestOutcome.SUCCESS
            return response
        except ProviderNotConfigured:
            outcome = RequestOutcome.PROVIDER_UNAVAILABLE
            error_category = "invalid_configuration"
            raise
        except ProviderUnavailable:
            outcome = RequestOutcome.PROVIDER_UNAVAILABLE
            error_category = "provider_unavailable"
            raise
        except asyncio.CancelledError:
            outcome = RequestOutcome.CANCELLED
            error_category = "cancelled"
            raise
        except Exception:
            outcome = RequestOutcome.FAILED
            error_category = "provider_failure"
            raise
        finally:
            completed_at = _utcnow()
            if provider_started_at is not None and provider_completed_at is None:
                provider_completed_at = completed_at
                if provider_latency_ms is None and provider_started_monotonic is not None:
                    provider_latency_ms = _elapsed_ms(provider_started_monotonic)
            try:
                observation = UsageObservation(
                    request_id=request_id,
                    provider=provider_name,
                    model=model_name,
                    operation=OperationType.LEGACY_GENERATE,
                    started_at=started_at,
                    completed_at=completed_at,
                    latency_ms=_elapsed_ms(started_monotonic),
                    provider_started_at=provider_started_at,
                    provider_completed_at=provider_completed_at,
                    provider_latency_ms=provider_latency_ms,
                    outcome=outcome,
                    error_category=error_category,
                    usage=usage,
                    usage_source=usage_source,
                    feature=request.agent,
                    module="intelligence",
                    metadata={"request_type": "legacy_agents_respond"},
                )
            except Exception:  # noqa: BLE001 - monitoring must never interrupt generation.
                with suppress(Exception):
                    self._observability.logger.log_tracking_failure(
                        OperationType.LEGACY_GENERATE.value
                    )
            self._observability.record_safely(observation)
