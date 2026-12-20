"""Isolated Google GenAI SDK client initialization and lifecycle management."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from google import genai
from google.genai import types

from app.core.config import Settings
from app.core.constants import PLACEHOLDER_GEMINI_API_KEY, PLACEHOLDER_GEMINI_MODEL
from app.llm.exceptions import InvalidModelConfigurationError
from app.llm.providers.gemini.capabilities import GEMINI_PROVIDER_ID


@dataclass(frozen=True)
class GeminiClientConfig:
    """Validated Gemini configuration decoupled from raw SecretStr objects."""

    api_key: str
    default_model: str
    timeout_seconds: float
    default_temperature: float
    default_max_output_tokens: int | None


def is_gemini_configured(settings: Settings) -> bool:
    """Return True when non-placeholder Gemini API key and model settings are present."""
    raw_key = settings.gemini_api_key.get_secret_value().strip() if settings.gemini_api_key else ""
    raw_model = settings.gemini_model.strip() if settings.gemini_model else ""
    return bool(
        raw_key
        and raw_key != PLACEHOLDER_GEMINI_API_KEY
        and raw_model
        and raw_model != PLACEHOLDER_GEMINI_MODEL
    )


def validate_gemini_settings(settings: Settings) -> GeminiClientConfig:
    """Validate required Gemini configuration without echoing any secret values."""
    raw_key = settings.gemini_api_key.get_secret_value().strip() if settings.gemini_api_key else ""
    raw_model = settings.gemini_model.strip() if settings.gemini_model else ""

    if not raw_key or raw_key == PLACEHOLDER_GEMINI_API_KEY:
        raise InvalidModelConfigurationError(
            "GEMINI_API_KEY is missing or set to a placeholder value.",
            provider_id=GEMINI_PROVIDER_ID,
        )
    if not raw_model or raw_model == PLACEHOLDER_GEMINI_MODEL:
        raise InvalidModelConfigurationError(
            "GEMINI_MODEL is missing or set to a placeholder value.",
            provider_id=GEMINI_PROVIDER_ID,
        )
    return GeminiClientConfig(
        api_key=raw_key,
        default_model=raw_model,
        timeout_seconds=settings.model_timeout_seconds,
        default_temperature=settings.ai_default_temperature,
        default_max_output_tokens=settings.ai_default_max_output_tokens,
    )


def create_gemini_client(config: GeminiClientConfig) -> genai.Client:
    """Construct a google-genai Client with bounded timeout and zero hidden retries.

    Retries/backoff belong to Task 10, so HttpRetryOptions.attempts is pinned to 1.
    """
    timeout_ms = max(1_000, int(config.timeout_seconds * 1_000))
    return genai.Client(
        api_key=config.api_key,
        http_options=types.HttpOptions(
            timeout=timeout_ms,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )


async def close_gemini_async_client(client: Any) -> None:
    """Close underlying async client resources safely if supported."""
    aclient = getattr(client, "aio", None)
    if aclient is not None and callable(getattr(aclient, "aclose", None)):
        await aclient.aclose()
    elif callable(getattr(client, "close", None)):
        client.close()
