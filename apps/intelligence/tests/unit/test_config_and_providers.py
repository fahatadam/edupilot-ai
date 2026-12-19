import httpx
import pytest
from openai import APIConnectionError
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.core.constants import (
    PLACEHOLDER_OPENAI_API_KEY,
    PLACEHOLDER_OPENAI_MODEL,
    PLACEHOLDER_SHARED_SECRET,
)
from app.core.exceptions import ProviderNotConfigured, ProviderUnavailable
from app.providers.adapters.openai import OpenAIProvider
from app.providers.factory import build_provider, is_provider_configured

VALID_SECRET = "unit-test-internal-secret-0123456789abcdef"


@pytest.mark.parametrize(
    "secret",
    ["short", " " * 40, PLACEHOLDER_SHARED_SECRET],
)
def test_configuration_rejects_weak_or_placeholder_internal_secret(secret: str) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ai_engine_shared_secret=secret)


@pytest.mark.parametrize("env", ["staging", "production"])
def test_deployed_configuration_requires_internal_secret(env: str) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, app_env=env, ai_engine_shared_secret=None)  # type: ignore[arg-type]


@pytest.mark.parametrize("env", ["staging", "production"])
def test_deployed_configuration_rejects_debug_mode(env: str) -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            app_env=env,  # type: ignore[arg-type]
            app_debug=True,
            ai_engine_shared_secret=VALID_SECRET,
        )


@pytest.mark.parametrize("env", ["staging", "production"])
def test_deployed_configuration_requires_json_logs(env: str) -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            app_env=env,  # type: ignore[arg-type]
            log_format="text",
            ai_engine_shared_secret=VALID_SECRET,
        )


def test_development_and_test_settings_defaults_and_docs_policy() -> None:
    dev = Settings(_env_file=None, app_env="development")
    assert dev.expose_docs is True
    assert dev.host == "127.0.0.1"
    assert dev.model_provider == "disabled"
    assert dev.gemini_api_key is None

    prod = Settings(
        _env_file=None,
        app_env="production",
        ai_engine_shared_secret=VALID_SECRET,
    )
    assert prod.expose_docs is False
    assert prod.app_debug is False
    assert prod.log_format == "json"


def test_secrets_are_masked_in_representations_and_safe_summary() -> None:
    openai_secret = "sk-fake-unit-test-secret-value-987654"
    gemini_secret = "AIzaFakeUnitTestSecretValue123456"
    settings = Settings(
        _env_file=None,
        app_env="test",
        ai_engine_shared_secret=VALID_SECRET,
        openai_api_key=openai_secret,
        gemini_api_key=gemini_secret,
    )
    rendered = f"{settings!r} {settings!s} {settings.safe_summary()}"
    for raw in (VALID_SECRET, openai_secret, gemini_secret):
        assert raw not in rendered


def test_get_settings_error_does_not_echo_secret_values(monkeypatch: pytest.MonkeyPatch) -> None:
    leaked = "short-secret-never-echo"
    monkeypatch.setenv("AI_ENGINE_SHARED_SECRET", leaked)
    get_settings.cache_clear()
    try:
        with pytest.raises(RuntimeError) as exc_info:
            get_settings()
        assert leaked not in str(exc_info.value)
    finally:
        get_settings.cache_clear()


def test_allowed_hosts_parsing() -> None:
    settings = Settings(
        _env_file=None,
        ALLOWED_HOSTS=" ai-engine , intelligence.internal , ",
    )
    assert settings.allowed_hosts == ["ai-engine", "intelligence.internal"]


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


def test_gemini_sdk_is_importable_without_network_calls() -> None:
    from google import genai
    from google.genai import types

    assert hasattr(genai, "Client")
    assert hasattr(types, "GenerateContentConfig")


def test_generation_defaults_validation() -> None:
    defaults = Settings(_env_file=None)
    assert defaults.ai_default_temperature == 0.7
    assert defaults.ai_default_max_output_tokens is None

    configured = Settings(
        _env_file=None,
        ai_default_temperature=0.2,
        ai_default_max_output_tokens=2048,
    )
    assert configured.ai_default_temperature == 0.2
    assert configured.ai_default_max_output_tokens == 2048

    with pytest.raises(ValidationError):
        Settings(_env_file=None, ai_default_temperature=2.5)
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ai_default_max_output_tokens=0)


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
