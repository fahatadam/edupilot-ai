from app.core.config import Settings
from app.core.errors import ProviderNotConfigured
from app.llm.provider import ModelProvider


def build_provider(settings: Settings) -> ModelProvider:
    if settings.model_provider == "openai":
        from app.llm.openai_provider import OpenAIProvider

        return OpenAIProvider(settings)
    raise ProviderNotConfigured("No model provider is configured.")
