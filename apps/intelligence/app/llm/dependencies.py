"""FastAPI dependency injection and settings-driven assembly for LLMManager.

Keeps vendor SDK imports completely out of the shared LLM layer by delegating
provider construction to adapter-level managed factories.
"""

from __future__ import annotations

from fastapi import Request

from app.core.config import Settings
from app.llm.exceptions import InvalidModelConfigurationError
from app.llm.manager import LLMManager
from app.llm.providers.gemini import (
    GEMINI_PROVIDER_ID,
    create_managed_gemini_provider,
    is_gemini_configured,
)
from app.observability.dependencies import build_observability_manager


def build_llm_manager(settings: Settings) -> LLMManager:
    """Construct an LLMManager wired to configured provider factories from Settings.

    Does not perform any outbound network requests. Actual SDK client creation
    occurs during `await manager.startup()`, and teardown runs in `await manager.shutdown()`.
    """
    default_provider: str | None = (
        None if settings.model_provider == "disabled" else settings.model_provider
    )
    default_model: str | None = None
    if settings.model_provider == "gemini" and settings.gemini_model:
        default_model = settings.gemini_model.strip() or None
    elif settings.model_provider == "openai" and settings.openai_model:
        default_model = settings.openai_model.strip() or None

    manager = LLMManager(
        default_provider=default_provider,
        default_model=default_model,
        observability=build_observability_manager(settings),
    )

    if settings.model_provider == "gemini" or is_gemini_configured(settings):
        gemini_default = settings.gemini_model.strip() if settings.gemini_model else None
        manager.register_provider_factory(
            GEMINI_PROVIDER_ID,
            lambda: create_managed_gemini_provider(settings),
            default_model=gemini_default or None,
        )

    return manager


def get_llm_manager(request: Request) -> LLMManager:
    """FastAPI dependency returning the lifespan-managed LLMManager instance."""
    manager = getattr(request.app.state, "llm_manager", None)
    if isinstance(manager, LLMManager):
        return manager
    raise InvalidModelConfigurationError(
        "LLM Manager has not been initialized by the application lifespan."
    )
