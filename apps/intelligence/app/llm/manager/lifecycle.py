"""Provider lifecycle state and initialization/shutdown primitives for the LLM Manager.

Contains zero vendor SDK imports and zero concrete provider imports.
"""

from __future__ import annotations

import inspect
import logging
import re
from collections.abc import Awaitable, Callable
from enum import StrEnum
from typing import Any

from app.llm.capabilities import ProviderCapabilities
from app.llm.exceptions import InvalidModelConfigurationError, ProviderError
from app.llm.interfaces import LLMProvider

logger = logging.getLogger("edupilot.intelligence.llm.manager")

_PROVIDER_ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
_REQUIRED_CALLABLES = ("get_model_metadata", "generate", "stream", "generate_structured")

ShutdownHook = Callable[[], Awaitable[None] | None]
ManagedProviderResult = LLMProvider | tuple[LLMProvider, ShutdownHook | None]
ProviderFactory = Callable[[], ManagedProviderResult | Awaitable[ManagedProviderResult]]


class ProviderState(StrEnum):
    """Operational lifecycle states tracked per registered LLM provider."""

    REGISTERED = "registered"
    READY = "ready"
    FAILED = "failed"
    SHUTDOWN = "shutdown"


def validate_provider_id(provider_id: str) -> str:
    """Normalize and validate a stable lowercase provider identifier."""
    if not isinstance(provider_id, str):
        raise InvalidModelConfigurationError("Provider identifier must be a string.")
    normalized = provider_id.strip()
    if not _PROVIDER_ID_PATTERN.fullmatch(normalized):
        raise InvalidModelConfigurationError(
            "Provider identifier must be 1-64 lowercase alphanumeric, '-' or '_' characters."
        )
    return normalized


def validate_provider_adapter(provider_id: str, candidate: object) -> LLMProvider:
    """Verify that an object conforms to the Task 02 LLMProvider Protocol."""
    try:
        if not isinstance(candidate, LLMProvider):
            raise InvalidModelConfigurationError(
                f"Adapter for provider '{provider_id}' does not implement LLMProvider.",
                provider_id=provider_id,
            )
    except InvalidModelConfigurationError:
        raise
    except Exception as error:
        raise InvalidModelConfigurationError(
            f"Adapter for provider '{provider_id}' failed protocol inspection.",
            provider_id=provider_id,
        ) from error

    for method_name in _REQUIRED_CALLABLES:
        if not callable(getattr(candidate, method_name, None)):
            raise InvalidModelConfigurationError(
                f"Adapter for provider '{provider_id}' has non-callable '{method_name}'.",
                provider_id=provider_id,
            )

    adapter_id = getattr(candidate, "provider_id", None)
    if not isinstance(adapter_id, str) or adapter_id.strip() != provider_id:
        raise InvalidModelConfigurationError(
            f"Adapter provider_id '{adapter_id}' does not match registered id '{provider_id}'.",
            provider_id=provider_id,
        )

    capabilities = getattr(candidate, "capabilities", None)
    if not isinstance(capabilities, ProviderCapabilities):
        raise InvalidModelConfigurationError(
            f"Adapter for provider '{provider_id}' must expose ProviderCapabilities.",
            provider_id=provider_id,
        )

    return candidate


async def _invoke_shutdown_hook(hook: ShutdownHook | None) -> None:
    if hook is None:
        return
    outcome = hook()
    if inspect.isawaitable(outcome):
        await outcome


class ProviderRegistration:
    """Tracks a registered provider adapter or factory along with lifecycle state."""

    def __init__(
        self,
        *,
        provider_id: str,
        adapter: LLMProvider | None = None,
        factory: ProviderFactory | None = None,
        default_model: str | None = None,
        allowed_models: frozenset[str] | None = None,
        shutdown_hook: ShutdownHook | None = None,
    ) -> None:
        if (adapter is None) == (factory is None):
            raise InvalidModelConfigurationError(
                "Exactly one of 'adapter' or 'factory' must be supplied.",
                provider_id=provider_id,
            )
        self.provider_id = provider_id
        self.default_model = default_model
        self.allowed_models = allowed_models
        self._adapter = adapter
        self._factory = factory
        self._initial_shutdown_hook = shutdown_hook
        self._factory_shutdown_hook: ShutdownHook | None = None
        self.state: ProviderState = ProviderState.REGISTERED
        self.failure_reason: str | None = None

    @property
    def adapter(self) -> LLMProvider | None:
        """Return the initialized adapter instance if available."""
        return self._adapter

    @property
    def is_ready(self) -> bool:
        """Return True only when the provider initialized cleanly and has not shut down."""
        return self.state is ProviderState.READY and self._adapter is not None

    async def initialize(self) -> None:
        """Initialize the provider idempotently without making external inference calls."""
        if self.is_ready:
            return

        self.failure_reason = None
        try:
            if self._adapter is None:
                assert self._factory is not None
                raw_outcome = self._factory()
                resolved: Any = (
                    await raw_outcome if inspect.isawaitable(raw_outcome) else raw_outcome
                )
                factory_hook: ShutdownHook | None = None
                if isinstance(resolved, tuple):
                    if len(resolved) != 2:
                        raise InvalidModelConfigurationError(
                            f"Factory for provider '{self.provider_id}' returned an invalid tuple.",
                            provider_id=self.provider_id,
                        )
                    candidate, hook_candidate = resolved
                    if hook_candidate is not None and not callable(hook_candidate):
                        raise InvalidModelConfigurationError(
                            f"Shutdown hook for provider '{self.provider_id}' must be callable.",
                            provider_id=self.provider_id,
                        )
                    factory_hook = hook_candidate
                else:
                    candidate = resolved

                validated = validate_provider_adapter(self.provider_id, candidate)
                self._adapter = validated
                self._factory_shutdown_hook = factory_hook
            else:
                self._adapter = validate_provider_adapter(self.provider_id, self._adapter)

            self.state = ProviderState.READY
            logger.info("llm_provider_ready", extra={"provider": self.provider_id})
        except ProviderError as error:
            self.state = ProviderState.FAILED
            self.failure_reason = error.message
            logger.warning(
                "llm_provider_init_failed",
                extra={"provider": self.provider_id, "category": str(error.category)},
            )
            raise
        except Exception as error:
            self.state = ProviderState.FAILED
            self.failure_reason = "Provider initialization failed."
            logger.warning(
                "llm_provider_init_failed",
                extra={"provider": self.provider_id, "category": "unexpected_init_error"},
            )
            raise InvalidModelConfigurationError(
                f"Provider '{self.provider_id}' failed to initialize.",
                provider_id=self.provider_id,
            ) from error

    async def shutdown(self) -> None:
        """Release provider resources idempotently and mark state as SHUTDOWN."""
        if self.state is ProviderState.SHUTDOWN:
            return

        for hook in (self._factory_shutdown_hook, self._initial_shutdown_hook):
            if hook is None:
                continue
            try:
                await _invoke_shutdown_hook(hook)
            except Exception:  # noqa: BLE001 - shutdown must proceed across all providers safely.
                logger.warning(
                    "llm_provider_shutdown_error",
                    extra={"provider": self.provider_id},
                )

        self._factory_shutdown_hook = None
        if self._factory is not None:
            self._adapter = None
        self.state = ProviderState.SHUTDOWN
        logger.info("llm_provider_shutdown", extra={"provider": self.provider_id})
