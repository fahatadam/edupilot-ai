import httpx
import pytest
from openai import APIConnectionError
from pydantic import ValidationError

from app.core.config import Settings
from app.core.constants import (
    PLACEHOLDER_OPENAI_API_KEY,
    PLACEHOLDER_OPENAI_MODEL,
    PLACEHOLDER_SHARED_SECRET,
)
from app.core.exceptions import ProviderNotConfigured, ProviderUnavailable
from app.providers.adapters.openai import OpenAIProvider
from app.providers.factory import build_provider, is_provider_configured


@pytest.mark.parametrize(
    "secret",
    ["short", " " * 40, PLACEHOLDER_SHARED_SECRET],
)
def test_configuration_rejects_weak_or_placeholder_internal_secret(secret: str) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ai_engine_shared_secret=secret)


def test_production_configuration_requires_internal_secret() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, app_env="production", ai_engine_shared_secret=None)


def test_disabled_provider_fails_explicitly() -> None:
    settings = Settings(_env_file=None, model_provider="disabled")
    assert is_provider_configured(settings) is False
    with pytest.raises(ProviderNotConfigured):
        build_provider(settings)


def test_gemini_placeholder_fails_explicitly() -> None:
    settings = Settings(
        _env_file=None,
        model_provider="gemini",
        gemini_api_key="test-key",
        gemini_model="gemini-example",
    )
    assert is_provider_configured(settings) is False
    with pytest.raises(ProviderNotConfigured):
        build_provider(settings)


@pytest.mark.parametrize(
    ("api_key", "model"),
    [
        (None, "gpt-5-mini"),
        ("", "gpt-5-mini"),
        ("   ", "gpt-5-mini"),
        (PLACEHOLDER_OPENAI_API_KEY, "gpt-5-mini"),
        ("sk-test-only", None),
        ("sk-test-only", ""),
        ("sk-test-only", "   "),
        ("sk-test-only", PLACEHOLDER_OPENAI_MODEL),
    ],
)
def test_openai_provider_rejects_missing_empty_or_placeholder_credentials(
    api_key: str | None, model: str | None
) -> None:
    settings = Settings(
        _env_file=None,
        model_provider="openai",
        openai_api_key=api_key,
        openai_model=model,
    )
    assert is_provider_configured(settings) is False
    with pytest.raises(ProviderNotConfigured):
        build_provider(settings)


def test_openai_readiness_check_does_not_allocate_client() -> None:
    settings = Settings(
        _env_file=None,
        model_provider="openai",
        openai_api_key="sk-test-only",
        openai_model="gpt-5-mini",
    )
    assert is_provider_configured(settings) is True


@pytest.mark.asyncio
async def test_openai_provider_sanitizes_errors_and_closes_client() -> None:
    closed = False

    class FakeResponses:
        async def create(self, **kwargs: object) -> None:
            raise APIConnectionError(request=httpx.Request("POST", "https://api.openai.com/v1"))

    class FakeClient:
        responses = FakeResponses()

        async def close(self) -> None:
            nonlocal closed
            closed = True

    provider = OpenAIProvider(
        Settings(
            _env_file=None,
            model_provider="openai",
            openai_api_key="sk-test-only",
            openai_model="gpt-5-mini",
        )
    )
    await provider.client.close()
    provider.client = FakeClient()  # type: ignore[assignment]

    with pytest.raises(ProviderUnavailable):
        await provider.generate(instructions="Test", message="Question", history=[])
    assert closed is True
