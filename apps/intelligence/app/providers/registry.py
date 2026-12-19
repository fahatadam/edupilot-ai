"""Provider registry mapping explicit configuration IDs to adapter builders."""

from collections.abc import Callable

from app.core.config import Settings
from app.providers.base import ModelProvider


def _build_openai(settings: Settings) -> ModelProvider:
    from app.providers.adapters.openai import OpenAIProvider

    return OpenAIProvider(settings)


def _build_gemini(settings: Settings) -> ModelProvider:
    from app.providers.adapters.gemini import GeminiProvider

    return GeminiProvider(settings)


ProviderBuilder = Callable[[Settings], ModelProvider]

PROVIDER_BUILDERS: dict[str, ProviderBuilder] = {
    "openai": _build_openai,
    "gemini": _build_gemini,
}
