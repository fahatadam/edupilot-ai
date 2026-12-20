"""Centralized, provider-independent LLM Manager for EduPilot AI.

Acts as the single entry point for all language model interactions inside the
Intelligence Service. Application services and agents depend strictly on LLMManager
and standardized contracts — never on vendor SDKs or concrete provider adapters.
"""

from __future__ import annotations

import asyncio
import inspect
import time
from collections.abc import AsyncIterator, Iterable

from app.llm.capabilities import ProviderCapabilities
from app.llm.contracts import (
    GenerationRequest,
    GenerationResponse,
    ModelMetadata,
    StreamEvent,
    StreamEventType,
    StructuredOutputResponse,
    StructuredOutputSpec,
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
from app.llm.manager.resolver import ProviderModelResolver


class LLMManager:
    """Centralized gateway coordinating provider lifecycle, routing, and generation."""

    def __init__(
        self,
        *,
        registry: ProviderRegistry | None = None,
        default_provider: str | None = None,
        default_model: str | None = None,
    ) -> None:
        self._registry = registry if registry is not None else ProviderRegistry()
        self._resolver = ProviderModelResolver(
            registry=self._registry,
            default_provider=default_provider,
            default_model=default_model,
        )
        self._started = False

    @property
    def registry(self) -> ProviderRegistry:
        """Underlying provider registry managed by this instance."""
        return self._registry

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
        target = self._resolver.resolve(
            provider_id=provider_id,
            request_provider=request.provider,
            request_model=request.model,
        )
        self._resolver.validate_for_generate(target, request)
        effective_request = request.model_copy(
            update={"provider": target.provider_id, "model": target.model_id}
        )
        started = time.perf_counter()
        try:
            response = await target.provider.generate(effective_request)
        except ProviderError:
            raise
        except Exception as error:
            raise ProviderExecutionError(
                "Provider failed while generating text.",
                provider_id=target.provider_id,
            ) from error

        elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
        updates: dict[str, object] = {}
        if response.request_id is None and request.request_id is not None:
            updates["request_id"] = request.request_id
        if response.latency_ms is None:
            updates["latency_ms"] = elapsed_ms
        return response.model_copy(update=updates) if updates else response

    async def generate_structured(
        self,
        request: GenerationRequest,
        output_spec: StructuredOutputSpec | None = None,
        *,
        provider_id: str | None = None,
    ) -> StructuredOutputResponse:
        """Resolve provider/model, verify capabilities, and execute structured generation."""
        active_spec = output_spec if output_spec is not None else request.structured_output
        if active_spec is None:
            raise InvalidGenerationRequestError(
                "generate_structured() requires an explicit output_spec or request.structured_output."
            )
        if (
            output_spec is not None
            and request.structured_output is not None
            and output_spec != request.structured_output
        ):
            raise InvalidGenerationRequestError(
                "Conflicting StructuredOutputSpec between argument and request.structured_output."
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
        started = time.perf_counter()
        try:
            response = await target.provider.generate_structured(effective_request, active_spec)
        except ProviderError:
            raise
        except Exception as error:
            raise ProviderExecutionError(
                "Provider failed while generating structured output.",
                provider_id=target.provider_id,
            ) from error

        elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
        updates: dict[str, object] = {}
        if response.request_id is None and request.request_id is not None:
            updates["request_id"] = request.request_id
        if response.latency_ms is None:
            updates["latency_ms"] = elapsed_ms
        return response.model_copy(update=updates) if updates else response

    async def stream(
        self,
        request: GenerationRequest,
        *,
        provider_id: str | None = None,
    ) -> AsyncIterator[StreamEvent]:
        """Resolve provider/model, verify capabilities, and yield normalized StreamEvents."""
        target = self._resolver.resolve(
            provider_id=provider_id,
            request_provider=request.provider,
            request_model=request.model,
        )
        self._resolver.validate_for_stream(target, request)
        effective_request = request.model_copy(
            update={"provider": target.provider_id, "model": target.model_id}
        )

        try:
            iterator = target.provider.stream(effective_request)
        except ProviderError:
            raise
        except Exception as error:
            raise ProviderExecutionError(
                "Provider failed while initializing stream.",
                provider_id=target.provider_id,
            ) from error

        started_emitted = False
        try:
            async for event in iterator:
                if event.event_type is StreamEventType.STARTED:
                    started_emitted = True
                yield event
        except (asyncio.CancelledError, GeneratorExit):
            raise
        except ProviderError:
            raise
        except Exception as error:
            if not started_emitted:
                raise ProviderExecutionError(
                    "Provider failed while streaming response.",
                    provider_id=target.provider_id,
                ) from error
            yield StreamEvent(
                event_type=StreamEventType.ERROR,
                provider=target.provider_id,
                model=target.model_id,
                error_category=ProviderErrorCategory.PROVIDER_FAILURE,
                error_message="Provider failed while streaming response.",
            )
        finally:
            aclose = getattr(iterator, "aclose", None)
            if callable(aclose):
                close_outcome = aclose()
                if inspect.isawaitable(close_outcome):
                    await close_outcome
