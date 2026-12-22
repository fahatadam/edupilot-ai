"""Centralized, provider-independent LLM Manager for EduPilot AI.

Acts as the single entry point for all language model interactions inside the
Intelligence Service. Application services and agents depend strictly on LLMManager
and standardized contracts â€” never on vendor SDKs or concrete provider adapters.
"""

from __future__ import annotations

import asyncio
import inspect
import re
import time
import uuid
from collections.abc import AsyncIterator, Iterable
from contextlib import suppress
from datetime import UTC, datetime

from app.llm.capabilities import ProviderCapabilities
from app.llm.contracts import (
    GenerationRequest,
    GenerationResponse,
    ModelMetadata,
    StreamEvent,
    StreamEventType,
    StructuredOutputResponse,
    StructuredOutputSpec,
    TokenUsage,
    merge_cumulative_usage,
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
)
from app.llm.exceptions import (
    InvalidGenerationRequestError,
    ProviderError,
    ProviderErrorCategory,
    ProviderExecutionError,
)
from app.llm.interfaces import LLMProvider
from app.llm.manager.lifecycle import (
    ProviderFactory,
    ProviderRegistration,
    ProviderState,
    ShutdownHook,
)
from app.llm.manager.registry import ProviderRegistry
from app.llm.manager.resolver import ProviderModelResolver, ResolvedTarget
from app.observability.context import get_usage_context
from app.observability.manager import ObservabilityManager
from app.usage.schemas import (
    OperationType,
    RequestOutcome,
    StreamingStatus,
    UsageObservation,
    UsageSource,
    sanitize_attribution_metadata,
)


def _utcnow() -> datetime:
    return datetime.now(UTC)


def _elapsed_ms(started_monotonic: float) -> float:
    return round(max(0.0, (time.perf_counter() - started_monotonic) * 1000.0), 2)


def _safe_identifier(value: object, *, fallback: str) -> str:
    if value is None:
        return fallback
    raw = str(value).strip().lower()
    cleaned = re.sub(r"[^a-z0-9_]", "_", raw)[:64]
    if not cleaned or not cleaned[0].isalpha():
        return fallback
    return cleaned


def _finish_reason_value(value: object) -> str | None:
    if value is None:
        return None
    raw = getattr(value, "value", value)
    return _safe_identifier(raw, fallback="unknown")


def _outcome_for_error(
    category: ProviderErrorCategory | str,
    *,
    partial_output: bool = False,
) -> RequestOutcome:
    raw = getattr(category, "value", str(category)).lower()
    if raw == ProviderErrorCategory.TIMEOUT.value:
        return RequestOutcome.TIMEOUT
    if raw == ProviderErrorCategory.RATE_LIMITED.value:
        return RequestOutcome.RATE_LIMITED
    if raw == "quota_exceeded":
        return RequestOutcome.QUOTA_EXCEEDED
    if raw in (
        ProviderErrorCategory.INVALID_CONFIGURATION.value,
        ProviderErrorCategory.AUTHENTICATION_FAILED.value,
    ):
        return RequestOutcome.PROVIDER_UNAVAILABLE
    if partial_output:
        return RequestOutcome.PARTIAL_SUCCESS
    if raw == ProviderErrorCategory.PROVIDER_FAILURE.value:
        return RequestOutcome.PROVIDER_UNAVAILABLE
    return RequestOutcome.FAILED


def _safe_provider_id(value: str | None) -> str:
    try:
        return validate_provider_identifier(value) if value else "unknown"
    except ValueError:
        return "unknown"


def _safe_model_id(value: str | None) -> str:
    try:
        return validate_model_identifier(value) if value else "unknown"
    except ValueError:
        return "unknown"


class LLMManager:
    """Centralized gateway coordinating provider lifecycle, routing, and generation."""

    def __init__(
        self,
        *,
        registry: ProviderRegistry | None = None,
        default_provider: str | None = None,
        default_model: str | None = None,
        observability: ObservabilityManager | None = None,
    ) -> None:
        self._registry = registry if registry is not None else ProviderRegistry()
        self._resolver = ProviderModelResolver(
            registry=self._registry,
            default_provider=default_provider,
            default_model=default_model,
        )
        self._observability = observability if observability is not None else ObservabilityManager()
        self._started = False

    @property
    def registry(self) -> ProviderRegistry:
        """Underlying provider registry managed by this instance."""
        return self._registry

    @property
    def observability(self) -> ObservabilityManager:
        """Centralized usage, cost, metrics, and safe-logging coordinator."""
        return self._observability

    @property
    def default_provider(self) -> str | None:
        """Configured fallback provider identifier, if any."""
        return self._resolver.default_provider

    @property
    def default_model(self) -> str | None:
        """Configured fallback model identifier for the default provider, if any."""
        return self._resolver.default_model

    @property
    def is_started(self) -> bool:
        """Return True when manager startup has executed and shutdown has not been called."""
        return self._started

    def register_provider(
        self,
        adapter: object,
        *,
        provider_id: str | None = None,
        default_model: str | None = None,
        allowed_models: Iterable[str] | None = None,
        shutdown_hook: ShutdownHook | None = None,
    ) -> ProviderRegistration:
        """Register an eager LLMProvider adapter instance."""
        return self._registry.register(
            adapter,
            provider_id=provider_id,
            default_model=default_model,
            allowed_models=allowed_models,
            shutdown_hook=shutdown_hook,
        )

    def register_provider_factory(
        self,
        provider_id: str,
        factory: ProviderFactory,
        *,
        default_model: str | None = None,
        allowed_models: Iterable[str] | None = None,
        shutdown_hook: ShutdownHook | None = None,
    ) -> ProviderRegistration:
        """Register a deferred LLMProvider factory initialized during startup()."""
        return self._registry.register_factory(
            provider_id,
            factory,
            default_model=default_model,
            allowed_models=allowed_models,
            shutdown_hook=shutdown_hook,
        )

    def is_provider_registered(self, provider_id: str) -> bool:
        """Return True when provider_id is registered with the manager."""
        return self._registry.is_registered(provider_id)

    def is_provider_ready(self, provider_id: str) -> bool:
        """Return True when provider_id is registered and initialized in READY state."""
        return self._registry.is_ready(provider_id)

    def get_provider_state(self, provider_id: str) -> ProviderState:
        """Return the current ProviderState for a registered provider."""
        return self._registry.get_state(provider_id)

    def list_registered_providers(self) -> tuple[str, ...]:
        """Return all registered provider IDs."""
        return self._registry.list_registered()

    def list_ready_providers(self) -> tuple[str, ...]:
        """Return all provider IDs currently in READY state."""
        return self._registry.list_ready()

    def get_provider(self, provider_id: str | None = None) -> LLMProvider:
        """Return a ready LLMProvider by explicit ID or configured default."""
        resolved_id = self._resolver.resolve_provider_id(provider_id)
        return self._registry.get_ready_provider(resolved_id)

    def get_provider_capabilities(self, provider_id: str | None = None) -> ProviderCapabilities:
        """Return declared ProviderCapabilities for the target or default provider."""
        return self.get_provider(provider_id).capabilities

    def get_model_metadata(
        self,
        model: str | None = None,
        *,
        provider_id: str | None = None,
    ) -> ModelMetadata:
        """Resolve and return normalized ModelMetadata for the requested or default model."""
        target = self._resolver.resolve(provider_id=provider_id, request_model=model)
        return target.model_metadata

    async def initialize_provider(self, provider_id: str) -> ProviderState:
        """Initialize a specific registered provider on demand."""
        return await self._registry.initialize_provider(provider_id)

    async def startup(self, *, strict: bool = False) -> dict[str, ProviderState]:
        """Initialize registered providers idempotently without external network calls."""
        outcomes = await self._registry.initialize_all(strict=strict)
        self._started = True
        return outcomes

    async def shutdown(self) -> None:
        """Release all managed provider resources cleanly and idempotently."""
        await self._registry.shutdown_all()
        self._started = False

    async def generate(
        self,
        request: GenerationRequest,
        *,
        provider_id: str | None = None,
    ) -> GenerationResponse:
        """Resolve provider/model, verify capabilities, and execute text generation."""
        started_at = _utcnow()
        started_monotonic = time.perf_counter()
        request_id = self._usage_request_id(request)
        target: ResolvedTarget | None = None
        provider_started_at: datetime | None = None
        provider_completed_at: datetime | None = None
        provider_started_monotonic: float | None = None
        provider_latency_ms: float | None = None
        outcome = RequestOutcome.FAILED
        error_category: str | None = None
        usage: TokenUsage | None = None
        usage_source = UsageSource.UNAVAILABLE
        finish_reason: str | None = None
        tool_call_count = 0

        try:
            target = self._resolver.resolve(
                provider_id=provider_id,
                request_provider=request.provider,
                request_model=request.model,
            )
            self._resolver.validate_for_generate(target, request)
            effective_request = request.model_copy(
                update={"provider": target.provider_id, "model": target.model_id}
            )
            provider_started_at = _utcnow()
            provider_started_monotonic = time.perf_counter()
            try:
                response = await target.provider.generate(effective_request)
            except ProviderError:
                raise
            except Exception as error:
                raise ProviderExecutionError(
                    "Provider failed while generating text.",
                    provider_id=target.provider_id,
                ) from error

            provider_latency_ms = _elapsed_ms(provider_started_monotonic)
            provider_completed_at = _utcnow()
            elapsed_ms = provider_latency_ms
            collected = self._observability.collect_usage(response.usage)
            usage = collected.usage
            usage_source = collected.source
            outcome = RequestOutcome.SUCCESS
            finish_reason = _finish_reason_value(response.finish_reason)
            tool_call_count = len(response.tool_calls)
            updates: dict[str, object] = {}
            if response.request_id is None and request.request_id is not None:
                updates["request_id"] = request.request_id
            if response.latency_ms is None:
                updates["latency_ms"] = elapsed_ms
            return response.model_copy(update=updates) if updates else response
        except ProviderError as error:
            outcome = _outcome_for_error(error.category)
            error_category = error.category.value
            failed_usage = self._observability.collect_usage(getattr(error, "usage", None))
            usage = failed_usage.usage
            usage_source = failed_usage.source
            raise
        except asyncio.CancelledError:
            outcome = RequestOutcome.CANCELLED
            raise
        finally:
            completed_at = _utcnow()
            if provider_started_at is not None and provider_completed_at is None:
                provider_completed_at = completed_at
                if provider_latency_ms is None and provider_started_monotonic is not None:
                    provider_latency_ms = _elapsed_ms(provider_started_monotonic)
            self._record_operation(
                request=request,
                request_id=request_id,
                operation=OperationType.GENERATE,
                target=target,
                provider_hint=provider_id,
                model_hint=request.model,
                started_at=started_at,
                completed_at=completed_at,
                latency_ms=_elapsed_ms(started_monotonic),
                provider_started_at=provider_started_at,
                provider_completed_at=provider_completed_at,
                provider_latency_ms=provider_latency_ms,
                first_token_at=None,
                time_to_first_token_ms=None,
                outcome=outcome,
                error_category=error_category,
                usage=usage,
                usage_source=usage_source,
                finish_reason=finish_reason,
                streaming_status=None,
                tool_call_count=tool_call_count,
            )

    async def generate_structured(
        self,
        request: GenerationRequest,
        output_spec: StructuredOutputSpec | None = None,
        *,
        provider_id: str | None = None,
    ) -> StructuredOutputResponse:
        """Resolve provider/model, verify capabilities, and execute structured generation."""
        started_at = _utcnow()
        started_monotonic = time.perf_counter()
        request_id = self._usage_request_id(request)
        target: ResolvedTarget | None = None
        provider_started_at: datetime | None = None
        provider_completed_at: datetime | None = None
        provider_started_monotonic: float | None = None
        provider_latency_ms: float | None = None
        outcome = RequestOutcome.FAILED
        error_category: str | None = None
        usage: TokenUsage | None = None
        usage_source = UsageSource.UNAVAILABLE
        finish_reason: str | None = None

        try:
            active_spec = output_spec if output_spec is not None else request.structured_output
            if active_spec is None:
                raise InvalidGenerationRequestError(
                    "generate_structured() requires an explicit output_spec or "
                    "request.structured_output."
                )
            if (
                output_spec is not None
                and request.structured_output is not None
                and output_spec != request.structured_output
            ):
                raise InvalidGenerationRequestError(
                    "Conflicting StructuredOutputSpec between argument and "
                    "request.structured_output."
                )

            target = self._resolver.resolve(
                provider_id=provider_id,
                request_provider=request.provider,
                request_model=request.model,
            )
            self._resolver.validate_for_structured(target, request, active_spec)
            effective_request = request.model_copy(
                update={
                    "provider": target.provider_id,
                    "model": target.model_id,
                    "structured_output": active_spec,
                }
            )
            provider_started_at = _utcnow()
            provider_started_monotonic = time.perf_counter()
            try:
                response = await target.provider.generate_structured(
                    effective_request,
                    active_spec,
                )
            except ProviderError:
                raise
            except Exception as error:
                raise ProviderExecutionError(
                    "Provider failed while generating structured output.",
                    provider_id=target.provider_id,
                ) from error

            provider_latency_ms = _elapsed_ms(provider_started_monotonic)
            provider_completed_at = _utcnow()
            elapsed_ms = provider_latency_ms
            collected = self._observability.collect_usage(response.usage)
            usage = collected.usage
            usage_source = collected.source
            outcome = RequestOutcome.SUCCESS
            finish_reason = _finish_reason_value(response.finish_reason)
            updates: dict[str, object] = {}
            if response.request_id is None and request.request_id is not None:
                updates["request_id"] = request.request_id
            if response.latency_ms is None:
                updates["latency_ms"] = elapsed_ms
            return response.model_copy(update=updates) if updates else response
        except ProviderError as error:
            outcome = _outcome_for_error(error.category)
            error_category = error.category.value
            failed_usage = self._observability.collect_usage(getattr(error, "usage", None))
            usage = failed_usage.usage
            usage_source = failed_usage.source
            raise
        except asyncio.CancelledError:
            outcome = RequestOutcome.CANCELLED
            raise
        finally:
            completed_at = _utcnow()
            if provider_started_at is not None and provider_completed_at is None:
                provider_completed_at = completed_at
                if provider_latency_ms is None and provider_started_monotonic is not None:
                    provider_latency_ms = _elapsed_ms(provider_started_monotonic)
            self._record_operation(
                request=request,
                request_id=request_id,
                operation=OperationType.GENERATE_STRUCTURED,
                target=target,
                provider_hint=provider_id,
                model_hint=request.model,
                started_at=started_at,
                completed_at=completed_at,
                latency_ms=_elapsed_ms(started_monotonic),
                provider_started_at=provider_started_at,
                provider_completed_at=provider_completed_at,
                provider_latency_ms=provider_latency_ms,
                first_token_at=None,
                time_to_first_token_ms=None,
                outcome=outcome,
                error_category=error_category,
                usage=usage,
                usage_source=usage_source,
                finish_reason=finish_reason,
                streaming_status=None,
                tool_call_count=0,
            )

    async def stream(
        self,
        request: GenerationRequest,
        *,
        provider_id: str | None = None,
    ) -> AsyncIterator[StreamEvent]:
        """Resolve provider/model, verify capabilities, and yield normalized StreamEvents."""
        started_at = _utcnow()
        started_monotonic = time.perf_counter()
        request_id = self._usage_request_id(request)
        target: ResolvedTarget | None = None
        iterator: AsyncIterator[StreamEvent] | None = None
        provider_started_at: datetime | None = None
        provider_started_monotonic: float | None = None
        provider_completed_at: datetime | None = None
        provider_latency_ms: float | None = None
        first_token_at: datetime | None = None
        time_to_first_token_ms: float | None = None
        outcome = RequestOutcome.FAILED
        error_category: str | None = None
        usage: TokenUsage | None = None
        usage_source = UsageSource.UNAVAILABLE
        finish_reason: str | None = None
        streaming_status: StreamingStatus | None = None
        tool_call_count = 0
        started_emitted = False
        terminal_received = False
        emitted_output = False
        provider_wait_ms: float | None = None

        def mark_first_token() -> None:
            nonlocal first_token_at, time_to_first_token_ms
            if first_token_at is None:
                first_token_at = _utcnow()
                time_to_first_token_ms = _elapsed_ms(started_monotonic)

        try:
            target = self._resolver.resolve(
                provider_id=provider_id,
                request_provider=request.provider,
                request_model=request.model,
            )
            self._resolver.validate_for_stream(target, request)
            effective_request = request.model_copy(
                update={"provider": target.provider_id, "model": target.model_id}
            )
            provider_started_at = _utcnow()
            provider_started_monotonic = time.perf_counter()
            try:
                iterator = target.provider.stream(effective_request)
            except ProviderError:
                raise
            except Exception as error:
                raise ProviderExecutionError(
                    "Provider failed while initializing stream.",
                    provider_id=target.provider_id,
                ) from error

            while True:
                event: StreamEvent | None = None
                wait_started = time.perf_counter()
                try:
                    event = await anext(iterator)
                except StopAsyncIteration:
                    break
                finally:
                    provider_wait_ms = (provider_wait_ms or 0.0) + (
                        (time.perf_counter() - wait_started) * 1000.0
                    )
                if event is None:  # pragma: no cover - defensive guard.
                    continue
                if event.usage is not None:
                    collected = self._observability.collect_usage(event.usage)
                    if collected.usage is not None:
                        usage = merge_cumulative_usage(usage, collected.usage)
                        usage_source = collected.source

                if event.event_type is StreamEventType.STARTED:
                    started_emitted = True
                elif event.event_type is StreamEventType.TEXT_DELTA:
                    if event.delta:
                        emitted_output = True
                        mark_first_token()
                elif event.event_type is StreamEventType.TOOL_CALL:
                    if event.tool_calls:
                        emitted_output = True
                        mark_first_token()
                        tool_call_count += len(event.tool_calls)
                elif event.event_type is StreamEventType.COMPLETED:
                    terminal_received = True
                    if event.finish_reason is not None:
                        finish_reason = _finish_reason_value(event.finish_reason)
                    if error_category is None:
                        outcome = RequestOutcome.SUCCESS
                        streaming_status = StreamingStatus.COMPLETED
                    provider_completed_at = _utcnow()
                    provider_latency_ms = round(provider_wait_ms or 0.0, 2)
                elif event.event_type is StreamEventType.ERROR:
                    terminal_received = True
                    category = (
                        event.error_category
                        if event.error_category is not None
                        else ProviderErrorCategory.PROVIDER_FAILURE
                    )
                    error_category = category.value
                    outcome = _outcome_for_error(category, partial_output=emitted_output)
                    streaming_status = StreamingStatus.INTERRUPTED
                    provider_completed_at = _utcnow()
                    provider_latency_ms = round(provider_wait_ms or 0.0, 2)
                yield event

            if error_category is None:
                if terminal_received:
                    streaming_status = StreamingStatus.COMPLETED
                elif emitted_output:
                    outcome = RequestOutcome.PARTIAL_SUCCESS
                    streaming_status = StreamingStatus.INTERRUPTED
                else:
                    outcome = RequestOutcome.FAILED
                    streaming_status = StreamingStatus.INTERRUPTED
            if provider_completed_at is None:
                provider_completed_at = _utcnow()
                provider_latency_ms = round(provider_wait_ms or 0.0, 2)
        except (asyncio.CancelledError, GeneratorExit):
            if not terminal_received:
                outcome = RequestOutcome.CANCELLED
                streaming_status = StreamingStatus.CANCELLED
            raise
        except ProviderError as error:
            outcome = _outcome_for_error(error.category, partial_output=emitted_output)
            error_category = error.category.value
            streaming_status = StreamingStatus.INTERRUPTED
            provider_completed_at = _utcnow()
            provider_latency_ms = round(provider_wait_ms or 0.0, 2)
            failed_usage = self._observability.collect_usage(getattr(error, "usage", None))
            if failed_usage.usage is not None:
                usage = merge_cumulative_usage(usage, failed_usage.usage)
                usage_source = failed_usage.source
            raise
        except Exception as error:
            if not started_emitted:
                wrapped = ProviderExecutionError(
                    "Provider failed while streaming response.",
                    provider_id=target.provider_id if target is not None else None,
                )
                outcome = RequestOutcome.PROVIDER_UNAVAILABLE
                error_category = ProviderErrorCategory.PROVIDER_FAILURE.value
                streaming_status = StreamingStatus.INTERRUPTED
                raise wrapped from error
            outcome = _outcome_for_error(
                ProviderErrorCategory.PROVIDER_FAILURE,
                partial_output=emitted_output,
            )
            error_category = ProviderErrorCategory.PROVIDER_FAILURE.value
            streaming_status = StreamingStatus.INTERRUPTED
            yield StreamEvent(
                event_type=StreamEventType.ERROR,
                provider=target.provider_id if target is not None else "unknown",
                model=target.model_id if target is not None else "unknown",
                error_category=ProviderErrorCategory.PROVIDER_FAILURE,
                error_message="Provider failed while streaming response.",
            )
        finally:
            try:
                if iterator is not None:
                    aclose = getattr(iterator, "aclose", None)
                    if callable(aclose):
                        close_outcome = aclose()
                        if inspect.isawaitable(close_outcome):
                            await close_outcome
            finally:
                completed_at = _utcnow()
                if provider_started_at is not None and provider_completed_at is None:
                    provider_completed_at = completed_at
                if provider_latency_ms is None:
                    if provider_wait_ms is not None:
                        provider_latency_ms = round(provider_wait_ms, 2)
                    elif provider_started_monotonic is not None:
                        provider_latency_ms = _elapsed_ms(provider_started_monotonic)
                self._record_operation(
                    request=request,
                    request_id=request_id,
                    operation=OperationType.STREAM,
                    target=target,
                    provider_hint=provider_id,
                    model_hint=request.model,
                    started_at=started_at,
                    completed_at=completed_at,
                    latency_ms=_elapsed_ms(started_monotonic),
                    provider_started_at=provider_started_at,
                    provider_completed_at=provider_completed_at,
                    provider_latency_ms=provider_latency_ms,
                    first_token_at=first_token_at,
                    time_to_first_token_ms=time_to_first_token_ms,
                    outcome=outcome,
                    error_category=error_category,
                    usage=usage,
                    usage_source=usage_source,
                    finish_reason=finish_reason,
                    streaming_status=streaming_status,
                    tool_call_count=tool_call_count,
                )

    @staticmethod
    def _usage_request_id(request: GenerationRequest) -> str:
        context = get_usage_context()
        candidate = request.request_id or context.request_id
        if candidate is not None:
            try:
                return validate_request_identifier(candidate)
            except ValueError:
                pass
        return f"req_{uuid.uuid4().hex}"

    def _record_operation(
        self,
        *,
        request: GenerationRequest,
        request_id: str,
        operation: OperationType,
        target: ResolvedTarget | None,
        provider_hint: str | None,
        model_hint: str | None,
        started_at: datetime,
        completed_at: datetime,
        latency_ms: float,
        provider_started_at: datetime | None,
        provider_completed_at: datetime | None,
        provider_latency_ms: float | None,
        first_token_at: datetime | None,
        time_to_first_token_ms: float | None,
        outcome: RequestOutcome,
        error_category: str | None,
        usage: TokenUsage | None,
        usage_source: UsageSource,
        finish_reason: str | None,
        streaming_status: StreamingStatus | None,
        tool_call_count: int,
    ) -> None:
        context = get_usage_context()
        if target is not None:
            provider = target.provider_id
            model = target.model_id
        else:
            provider = _safe_provider_id(provider_hint or request.provider or self.default_provider)
            model = _safe_model_id(model_hint or request.model or self.default_model)
        try:
            observation = UsageObservation(
                request_id=request_id,
                provider=provider,
                model=model,
                operation=operation,
                started_at=started_at,
                completed_at=completed_at,
                latency_ms=latency_ms,
                provider_started_at=provider_started_at,
                provider_completed_at=provider_completed_at,
                provider_latency_ms=provider_latency_ms,
                first_token_at=first_token_at,
                time_to_first_token_ms=time_to_first_token_ms,
                outcome=outcome,
                error_category=error_category,
                usage=usage,
                usage_source=usage_source,
                feature=context.feature,
                module=context.module,
                retry_count=context.retry_count,
                workflow_id=context.workflow_id,
                tool_call_cycle=context.tool_call_cycle,
                finish_reason=finish_reason,
                streaming_status=streaming_status,
                tool_call_count=tool_call_count,
                metadata=sanitize_attribution_metadata(request.metadata),
            )
        except Exception:  # noqa: BLE001 - monitoring must never interrupt generation.
            with suppress(Exception):
                self._observability.logger.log_tracking_failure(operation.value)
            return
        self._observability.record_safely(observation)
