from app.core.config import Settings
from app.core.constants import PLACEHOLDER_OPENAI_API_KEY, PLACEHOLDER_OPENAI_MODEL
from app.core.exceptions import ProviderNotConfigured
from app.providers.base import ModelProvider
from app.providers.registry import PROVIDER_BUILDERS


def build_provider(settings: Settings) -> ModelProvider:
    """Construct the explicitly configured model provider or fail closed."""
    builder = PROVIDER_BUILDERS.get(settings.model_provider)
    if builder is None:
        raise ProviderNotConfigured("No model provider is configured.")
    return builder(settings)


def is_provider_configured(settings: Settings) -> bool:
    """Check provider readiness without allocating SDK clients or making network calls."""
    if settings.model_provider == "openai":
        api_key = (
            settings.openai_api_key.get_secret_value().strip() if settings.openai_api_key else ""
        )
        model = settings.openai_model.strip() if settings.openai_model else ""
        return bool(
            api_key
            and model
            and api_key != PLACEHOLDER_OPENAI_API_KEY
            and model != PLACEHOLDER_OPENAI_MODEL
        )
    # Gemini adapter is a placeholder until live integration is implemented.
    return False
