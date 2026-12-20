"""Provider registration, lookup, and lifecycle coordination for the LLM Manager.

Contains zero vendor SDK imports and zero concrete provider imports.
"""

from __future__ import annotations

from collections.abc import Iterable

from app.llm.exceptions import InvalidModelConfigurationError
from app.llm.interfaces import LLMProvider
from app.llm.manager.lifecycle import (
    ProviderFactory,
    ProviderRegistration,
    ProviderState,
    ShutdownHook,
    validate_provider_adapter,
    validate_provider_id,
)


def _normalize_optional_model(model: str | None, *, provider_id: str) -> str | None:
    if model is None:
        return None
    cleaned = model.strip()
    if not cleaned:
        raise InvalidModelConfigurationError(
            f"Default model for provider '{provider_id}' cannot be blank.",
            provider_id=provider_id,
        )
    return cleaned


def _normalize_allowed_models(
    allowed_models: Iterable[str] | None,
    *,
    default_model: str | None,
    provider_id: str,
) -> frozenset[str] | None:
    if allowed_models is None:
        return None
    cleaned_set = frozenset(item.strip() for item in allowed_models if item and item.strip())
    if not cleaned_set:
        raise InvalidModelConfigurationError(
            f"allowed_models for provider '{provider_id}' cannot be empty when specified.",
            provider_id=provider_id,
        )
    if default_model is not None and default_model not in cleaned_set:
        raise InvalidModelConfigurationError(
            f"Default model '{default_model}' is not in allowed_models for '{provider_id}'.",
            provider_id=provider_id,
        )
    return cleaned_set


class ProviderRegistry:
    """In-memory registry of LLMProvider adapters and lazy lifecycle factories."""

    def __init__(self) -> None:
        self._entries: dict[str, ProviderRegistration] = {}

    def register(
        self,
        adapter: object,
        *,
        provider_id: str | None = None,
        default_model: str | None = None,
        allowed_models: Iterable[str] | None = None,
        shutdown_hook: ShutdownHook | None = None,
    ) -> ProviderRegistration:
        """Validate and register an eager LLMProvider adapter instance."""
        raw_id = provider_id
        if raw_id is None:
            candidate_id = getattr(adapter, "provider_id", None)
            if not isinstance(candidate_id, str):
                raise InvalidModelConfigurationError(
                    "Adapter does not expose a string 'provider_id' attribute."
                )
            raw_id = candidate_id

        normalized_id = validate_provider_id(raw_id)
        if normalized_id in self._entries:
            raise InvalidModelConfigurationError(
                f"Provider '{normalized_id}' is already registered.",
                provider_id=normalized_id,
            )
        if shutdown_hook is not None and not callable(shutdown_hook):
            raise InvalidModelConfigurationError(
                f"Shutdown hook for provider '{normalized_id}' must be callable.",
                provider_id=normalized_id,
            )

        validated_adapter = validate_provider_adapter(normalized_id, adapter)
        normalized_default = _normalize_optional_model(default_model, provider_id=normalized_id)
        normalized_allowed = _normalize_allowed_models(
            allowed_models,
            default_model=normalized_default,
            provider_id=normalized_id,
        )

        registration = ProviderRegistration(
            provider_id=normalized_id,
            adapter=validated_adapter,
            default_model=normalized_default,
            allowed_models=normalized_allowed,
            shutdown_hook=shutdown_hook,
        )
        self._entries[normalized_id] = registration
        return registration

    def register_factory(
        self,
        provider_id: str,
        factory: ProviderFactory,
        *,
        default_model: str | None = None,
        allowed_models: Iterable[str] | None = None,
        shutdown_hook: ShutdownHook | None = None,
    ) -> ProviderRegistration:
        """Register a deferred provider factory invoked during manager startup."""
        normalized_id = validate_provider_id(provider_id)
        if normalized_id in self._entries:
            raise InvalidModelConfigurationError(
                f"Provider '{normalized_id}' is already registered.",
                provider_id=normalized_id,
            )
        if not callable(factory):
            raise InvalidModelConfigurationError(
                f"Factory for provider '{normalized_id}' must be callable.",
                provider_id=normalized_id,
            )
        if shutdown_hook is not None and not callable(shutdown_hook):
            raise InvalidModelConfigurationError(
                f"Shutdown hook for provider '{normalized_id}' must be callable.",
                provider_id=normalized_id,
            )

        normalized_default = _normalize_optional_model(default_model, provider_id=normalized_id)
        normalized_allowed = _normalize_allowed_models(
            allowed_models,
            default_model=normalized_default,
            provider_id=normalized_id,
        )

        registration = ProviderRegistration(
            provider_id=normalized_id,
            factory=factory,
            default_model=normalized_default,
            allowed_models=normalized_allowed,
            shutdown_hook=shutdown_hook,
        )
        self._entries[normalized_id] = registration
        return registration

    def is_registered(self, provider_id: str) -> bool:
        """Return True if a provider identifier exists in the registry."""
        if not isinstance(provider_id, str):
            return False
        return provider_id.strip() in self._entries

    def is_ready(self, provider_id: str) -> bool:
        """Return True if the provider is registered and in READY state."""
        if not isinstance(provider_id, str):
            return False
        entry = self._entries.get(provider_id.strip())
        return entry.is_ready if entry is not None else False

    def list_registered(self) -> tuple[str, ...]:
        """Return all registered provider identifiers in registration order."""
        return tuple(self._entries.keys())

    def list_ready(self) -> tuple[str, ...]:
        """Return all provider identifiers currently in READY state."""
        return tuple(pid for pid, entry in self._entries.items() if entry.is_ready)

    def get_registration(self, provider_id: str) -> ProviderRegistration:
        """Retrieve a registration entry or raise InvalidModelConfigurationError."""
        normalized_id = validate_provider_id(provider_id)
        entry = self._entries.get(normalized_id)
        if entry is None:
            raise InvalidModelConfigurationError(
                f"LLM provider '{normalized_id}' is not registered.",
                provider_id=normalized_id,
            )
        return entry

    def get_state(self, provider_id: str) -> ProviderState:
        """Return the current lifecycle state of a registered provider."""
        return self.get_registration(provider_id).state

    def get_ready_provider(self, provider_id: str) -> LLMProvider:
        """Return an initialized LLMProvider or raise InvalidModelConfigurationError."""
        entry = self.get_registration(provider_id)
        if not entry.is_ready or entry.adapter is None:
            detail = (
                f" Reason: {entry.failure_reason}"
                if entry.state is ProviderState.FAILED and entry.failure_reason
                else ""
            )
            raise InvalidModelConfigurationError(
                f"LLM provider '{entry.provider_id}' is not ready (state={entry.state}).{detail}",
                provider_id=entry.provider_id,
            )
        return entry.adapter

    async def initialize_provider(self, provider_id: str) -> ProviderState:
        """Initialize a single registered provider and return its resulting state."""
        entry = self.get_registration(provider_id)
        await entry.initialize()
        return entry.state

    async def initialize_all(self, *, strict: bool = False) -> dict[str, ProviderState]:
        """Initialize all registered providers.

        When strict=False (FastAPI lifespan default), initialization failures mark the
        affected provider FAILED without crashing service startup so liveness probes stay up.
        When strict=True, the first initialization failure raises immediately.
        """
        outcomes: dict[str, ProviderState] = {}
        for pid, entry in self._entries.items():
            try:
                await entry.initialize()
            except InvalidModelConfigurationError:
                if strict:
                    raise
            except Exception:
                if strict:
                    raise
            outcomes[pid] = entry.state
        return outcomes

    async def shutdown_all(self) -> None:
        """Shut down all registered providers in reverse registration order."""
        for entry in reversed(list(self._entries.values())):
            await entry.shutdown()
