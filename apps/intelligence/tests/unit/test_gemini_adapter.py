"""Unit and mocked integration tests for the Google Gemini LLMProvider adapter."""

from __future__ import annotations

from collections.abc import AsyncIterator
from types import SimpleNamespace
from typing import Any

import pytest
from google.genai import errors, types

from app.core.config import Settings
from app.core.constants import PLACEHOLDER_GEMINI_API_KEY, PLACEHOLDER_GEMINI_MODEL
from app.llm import (
    CapabilitySupport,
    ChatMessage,
    FinishReason,
    GenerationConfig,
    GenerationRequest,
    LLMProvider,
    MessageRole,
    ModelStatus,
    ProviderAuthenticationError,
    ProviderCapability,
    ProviderErrorCategory,
    ProviderExecutionError,
    ProviderRateLimitError,
    ProviderTimeoutError,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputSpec,
)
from app.llm.exceptions import (
    InvalidGenerationRequestError,
    InvalidModelConfigurationError,
    InvalidProviderResponseError,
)
from app.llm.providers.gemini import (
    GEMINI_PROVIDER_ID,
    GeminiProvider,
    create_gemini_client,
    get_gemini_model_metadata,
    validate_gemini_settings,
)
from app.llm.providers.gemini.mapping import (
    build_contents,
    build_generation_config,
    map_finish_reason,
    map_usage_metadata,
    translate_gemini_error,
)

FAKE_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"


def _settings(**overrides: Any) -> Settings:
    base: dict[str, Any] = {
        "_env_file": None,
        "app_env": "test",
        "gemini_api_key": FAKE_KEY,
        "gemini_model": "gemini-2.5-flash",
        "ai_default_temperature": 0.4,
        "ai_default_max_output_tokens": 1024,
        "model_timeout_seconds": 30,
    }
    base.update(overrides)
    return Settings(**base)


def _fake_response(
    text: str | None = "Hello from Gemini mock",
    finish_reason: Any = types.FinishReason.STOP,
    prompt_tokens: int | None = 12,
    candidates_tokens: int | None = 8,
    total_tokens: int | None = 20,
    thoughts_tokens: int | None = 3,
    model_version: str | None = "gemini-2.5-flash-001",
    block_reason: Any = None,
) -> SimpleNamespace:
    usage = SimpleNamespace(
        prompt_token_count=prompt_tokens,
        candidates_token_count=candidates_tokens,
        total_token_count=total_tokens,
        cached_content_token_count=None,
        thoughts_token_count=thoughts_tokens,
    )
    return SimpleNamespace(
        text=text,
        candidates=[SimpleNamespace(finish_reason=finish_reason)],
        usage_metadata=usage,
        model_version=model_version,
        prompt_feedback=SimpleNamespace(block_reason=block_reason) if block_reason else None,
    )


class _FakeAsyncModels:
    def __init__(
        self,
        *,
        response: Any = None,
        stream_chunks: list[Any] | None = None,
        error: Exception | None = None,
    ) -> None:
        self.response = response
        self.stream_chunks = stream_chunks or []
        self.error = error
        self.calls: list[dict[str, Any]] = []

    async def generate_content(self, **kwargs: Any) -> Any:
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return self.response

    async def generate_content_stream(self, **kwargs: Any) -> AsyncIterator[Any]:
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error

        async def _iter() -> AsyncIterator[Any]:
            for chunk in self.stream_chunks:
                yield chunk

        return _iter()


class _FakeClient:
    def __init__(self, models: _FakeAsyncModels) -> None:
        self.closed = False
        self.aio = SimpleNamespace(models=models, aclose=self._aclose)

    async def _aclose(self) -> None:
        self.closed = True


def test_gemini_adapter_conforms_to_task_02_protocol() -> None:
    provider = GeminiProvider.from_settings(_settings())
    assert isinstance(provider, LLMProvider)
    assert provider.provider_id == GEMINI_PROVIDER_ID
    assert provider.capabilities.supports(ProviderCapability.TEXT_GENERATION) is True
    assert provider.capabilities.supports(ProviderCapability.STREAMING) is True
    assert provider.capabilities.supports(ProviderCapability.STRUCTURED_OUTPUT) is True


@pytest.mark.parametrize(
    ("api_key", "model"),
    [
        (None, "gemini-2.5-flash"),
        ("", "gemini-2.5-flash"),
        ("   ", "gemini-2.5-flash"),
        (PLACEHOLDER_GEMINI_API_KEY, "gemini-2.5-flash"),
        (FAKE_KEY, None),
        (FAKE_KEY, ""),
        (FAKE_KEY, "   "),
        (FAKE_KEY, PLACEHOLDER_GEMINI_MODEL),
    ],
)
def test_validate_gemini_settings_rejects_missing_or_placeholder(
    api_key: str | None, model: str | None
) -> None:
    with pytest.raises(InvalidModelConfigurationError) as exc_info:
        validate_gemini_settings(_settings(gemini_api_key=api_key, gemini_model=model))
    assert exc_info.value.category is ProviderErrorCategory.INVALID_CONFIGURATION
    assert FAKE_KEY not in str(exc_info.value)


def test_create_gemini_client_sets_timeout_ms_and_single_attempt() -> None:
    config = validate_gemini_settings(_settings(model_timeout_seconds=12.5))
    client = create_gemini_client(config)
    opts = client._api_client._http_options
    assert opts.timeout == 12_500
    assert opts.retry_options is not None
    assert opts.retry_options.attempts == 1
    client.close()


def test_model_metadata_verified_vs_unknown_custom_model() -> None:
    flash_35 = get_gemini_model_metadata("gemini-3.5-flash-lite")
    assert flash_35.status is ModelStatus.AVAILABLE
    assert flash_35.context_window_tokens == 1_048_576
    assert flash_35.max_output_tokens == 65_536

    flash = get_gemini_model_metadata("gemini-2.5-flash")
    assert flash.status is ModelStatus.AVAILABLE
    assert flash.context_window_tokens == 1_048_576
    assert flash.max_output_tokens == 65_536

    unknown = get_gemini_model_metadata("gemini-custom-preview")
    assert unknown.status is ModelStatus.UNKNOWN
    assert unknown.context_window_tokens is None
    assert unknown.max_output_tokens is None
    assert unknown.capabilities.support_for(ProviderCapability.STREAMING) is (
        CapabilitySupport.UNKNOWN
    )


def test_request_and_parameter_mapping_preserves_system_instruction_and_order() -> None:
    req = GenerationRequest(
        prompt="Explain polymorphism.",
        system_instruction="Be a patient tutor.",
        history=(
            ChatMessage(role=MessageRole.USER, content="What is OOP?"),
            ChatMessage(role=MessageRole.ASSISTANT, content="A paradigm based on objects."),
        ),
        config=GenerationConfig(temperature=0.2, top_p=0.85, top_k=40, stop_sequences=("END",)),
    )
    contents = build_contents(req)
    assert [c.role for c in contents] == ["user", "model", "user"]
    assert contents[0].parts and contents[0].parts[0].text == "What is OOP?"
    assert contents[2].parts and contents[2].parts[0].text == "Explain polymorphism."

    gen_cfg = build_generation_config(
        req,
        default_temperature=0.7,
        default_max_output_tokens=2000,
    )
    assert gen_cfg.system_instruction == "Be a patient tutor."
    assert gen_cfg.temperature == 0.2
    assert gen_cfg.max_output_tokens == 2000
    assert gen_cfg.top_p == 0.85
    assert gen_cfg.top_k == 40
    assert gen_cfg.stop_sequences == ["END"]


def test_finish_reason_and_usage_mapping() -> None:
    assert map_finish_reason(types.FinishReason.STOP) is FinishReason.STOP
    assert map_finish_reason(types.FinishReason.MAX_TOKENS) is FinishReason.LENGTH
    assert map_finish_reason(types.FinishReason.SAFETY) is FinishReason.SAFETY
    assert map_finish_reason(types.FinishReason.RECITATION) is FinishReason.SAFETY
    assert map_finish_reason(types.FinishReason.MALFORMED_FUNCTION_CALL) is FinishReason.TOOL_CALL
    assert map_finish_reason(None) is FinishReason.UNKNOWN

    assert map_usage_metadata(None) is None
    usage = map_usage_metadata(
        SimpleNamespace(
            prompt_token_count=5,
            candidates_token_count=7,
            total_token_count=12,
            cached_content_token_count=2,
        )
    )
    assert usage is not None
    assert usage.total_tokens == 12
    assert usage.cached_tokens == 2


@pytest.mark.asyncio
async def test_mocked_generate_normalizes_response_and_model_override() -> None:
    models = _FakeAsyncModels(response=_fake_response())
    fake_client = _FakeClient(models)
    provider = GeminiProvider.from_settings(_settings(), client=fake_client)

    result = await provider.generate(
        GenerationRequest(prompt="Hi", model="gemini-2.5-pro", system_instruction="Tutor mode")
    )
    assert result.content == "Hello from Gemini mock"
    assert result.provider == "gemini"
    assert result.model == "gemini-2.5-pro"
    assert result.finish_reason is FinishReason.STOP
    assert result.usage is not None and result.usage.total_tokens == 20
    assert result.metadata["model_version"] == "gemini-2.5-flash-001"
    assert result.metadata["thoughts_tokens"] == 3
    assert models.calls[0]["model"] == "gemini-2.5-pro"
    assert models.calls[0]["config"].system_instruction == "Tutor mode"
    assert fake_client.closed is False  # Injected client must not be closed by adapter.


@pytest.mark.asyncio
async def test_empty_and_safety_blocked_responses_raise_invalid_response() -> None:
    empty_provider = GeminiProvider.from_settings(
        _settings(), client=_FakeClient(_FakeAsyncModels(response=_fake_response(text="")))
    )
    with pytest.raises(InvalidProviderResponseError):
        await empty_provider.generate(GenerationRequest(prompt="Hi"))

    blocked_provider = GeminiProvider.from_settings(
        _settings(),
        client=_FakeClient(
            _FakeAsyncModels(response=_fake_response(text="", finish_reason="SAFETY"))
        ),
    )
    with pytest.raises(InvalidProviderResponseError, match="safety"):
        await blocked_provider.generate(GenerationRequest(prompt="Hi"))


@pytest.mark.asyncio
async def test_structured_output_mapping_and_validation() -> None:
    schema = {"type": "object", "properties": {"answer": {"type": "string"}}}
    models = _FakeAsyncModels(response=_fake_response(text='{"answer": "42"}'))
    provider = GeminiProvider.from_settings(_settings(), client=_FakeClient(models))

    result = await provider.generate_structured(
        GenerationRequest(prompt="Meaning?"),
        StructuredOutputSpec(
            output_format=StructuredOutputFormat.JSON_SCHEMA,
            schema_name="Answer",
            json_schema=schema,
        ),
    )
    assert result.parsed == {"answer": "42"}
    assert result.output_format is StructuredOutputFormat.JSON_SCHEMA
    assert models.calls[0]["config"].response_mime_type == "application/json"
    assert models.calls[0]["config"].response_json_schema == schema

    with pytest.raises(InvalidGenerationRequestError):
        await provider.generate_structured(
            GenerationRequest(prompt="Missing schema"),
            StructuredOutputSpec(output_format=StructuredOutputFormat.JSON_SCHEMA),
        )

    bad_json_provider = GeminiProvider.from_settings(
        _settings(),
        client=_FakeClient(_FakeAsyncModels(response=_fake_response(text="not json"))),
    )
    with pytest.raises(InvalidProviderResponseError, match="malformed JSON"):
        await bad_json_provider.generate_structured(
            GenerationRequest(prompt="Broken"),
            StructuredOutputSpec(output_format=StructuredOutputFormat.JSON_OBJECT),
        )


@pytest.mark.asyncio
async def test_streaming_normalizes_chunks_and_errors() -> None:
    chunks = [
        _fake_response(
            text="Hello ",
            finish_reason=None,
            total_tokens=None,
            prompt_tokens=None,
            candidates_tokens=None,
        ),
        _fake_response(
            text="world",
            finish_reason=types.FinishReason.STOP,
            total_tokens=15,
            prompt_tokens=10,
            candidates_tokens=5,
        ),
    ]
    provider = GeminiProvider.from_settings(
        _settings(), client=_FakeClient(_FakeAsyncModels(stream_chunks=chunks))
    )
    events = [event async for event in provider.stream(GenerationRequest(prompt="Greet"))]
    assert [e.event_type for e in events] == [
        StreamEventType.STARTED,
        StreamEventType.TEXT_DELTA,
        StreamEventType.TEXT_DELTA,
        StreamEventType.COMPLETED,
    ]
    assert "".join(e.delta or "" for e in events) == "Hello world"
    assert events[-1].finish_reason is FinishReason.STOP
    assert events[-1].usage is not None and events[-1].usage.total_tokens == 15

    failing = GeminiProvider.from_settings(
        _settings(),
        client=_FakeClient(_FakeAsyncModels(error=TimeoutError("deadline"))),
    )
    error_events = [event async for event in failing.stream(GenerationRequest(prompt="Slow"))]
    assert [e.event_type for e in error_events] == [StreamEventType.STARTED, StreamEventType.ERROR]
    assert error_events[-1].error_category is ProviderErrorCategory.TIMEOUT


@pytest.mark.parametrize(
    ("status", "expected_cls", "retryable"),
    [
        (401, ProviderAuthenticationError, False),
        (403, ProviderAuthenticationError, False),
        (400, InvalidGenerationRequestError, False),
        (404, InvalidGenerationRequestError, False),
        (429, ProviderRateLimitError, True),
        (408, ProviderTimeoutError, True),
        (504, ProviderTimeoutError, True),
        (503, ProviderExecutionError, True),
    ],
)
def test_translate_gemini_api_errors_sanitized(
    status: int, expected_cls: type[Exception], retryable: bool
) -> None:
    err = errors.APIError(status, {"error": {"message": f"secret {FAKE_KEY}"}})
    translated = translate_gemini_error(err)
    assert isinstance(translated, expected_cls)
    assert translated.retryable is retryable
    assert FAKE_KEY not in translated.message


def test_translate_google_400_api_key_invalid_to_auth_error() -> None:
    err = errors.APIError(
        400,
        {
            "error": {
                "code": 400,
                "message": f"API key not valid. {FAKE_KEY}",
                "details": [{"reason": "API_KEY_INVALID"}],
            }
        },
    )
    translated = translate_gemini_error(err)
    assert isinstance(translated, ProviderAuthenticationError)
    assert translated.retryable is False
    assert FAKE_KEY not in translated.message
