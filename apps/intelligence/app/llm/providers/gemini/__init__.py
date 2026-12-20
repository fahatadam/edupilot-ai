"""Google Gemini provider adapter implementing the Task 02 LLMProvider Protocol."""

from app.llm.providers.gemini.adapter import GeminiProvider, create_managed_gemini_provider
from app.llm.providers.gemini.capabilities import (
    GEMINI_PROVIDER_CAPABILITIES,
    GEMINI_PROVIDER_ID,
    get_gemini_model_metadata,
)
from app.llm.providers.gemini.client import (
    GeminiClientConfig,
    close_gemini_async_client,
    create_gemini_client,
    is_gemini_configured,
    validate_gemini_settings,
)

__all__ = [
    "GEMINI_PROVIDER_CAPABILITIES",
    "GEMINI_PROVIDER_ID",
    "GeminiClientConfig",
    "GeminiProvider",
    "close_gemini_async_client",
    "create_gemini_client",
    "create_managed_gemini_provider",
    "get_gemini_model_metadata",
    "is_gemini_configured",
    "validate_gemini_settings",
]
