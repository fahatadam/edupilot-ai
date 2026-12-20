"""Unit tests verifying the provider-independent LLM abstraction layer."""

from __future__ import annotations

import ast
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.llm import (
    CapabilitySupport,
    ChatMessage,
    FinishReason,
    GenerationConfig,
    GenerationRequest,
    GenerationResponse,
    LLMProvider,
    MessageRole,
    ModelMetadata,
    ModelStatus,
    ProviderCapabilities,
    ProviderCapability,
    ProviderErrorCategory,
    ProviderRateLimitError,
    ProviderTimeoutError,
    StreamEvent,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputSpec,
    TokenUsage,
    UnsupportedCapabilityError,
)
from tests.fixtures.mock_providers import FullFeatureMockProvider, TextOnlyMockProvider

LLM_PACKAGE_ROOT = Path(__file__).resolve().parents[2] / "app" / "llm"
_FORBIDDEN_SDK_ROOTS = {"google", "openai", "anthropic", "langchain", "langgraph"}


async def _run_with_any_provider(provider: LLMProvider, prompt: str) -> GenerationResponse:
    """Simulated application consumer depending strictly on the LLMProvider Protocol."""
    return await provider.generate(GenerationRequest(prompt=prompt))


def test_abstraction_layer_imports_no_vendor_sdks() -> None:
    providers_dir = LLM_PACKAGE_ROOT / "providers"
    for py_file in LLM_PACKAGE_ROOT.rglob("*.py"):
        if providers_dir in py_file.parents:
            continue
        tree = ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name.split(".")[0] not in _FORBIDDEN_SDK_ROOTS, py_file
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in _FORBIDDEN_SDK_ROOTS, py_file


def test_multiple_mock_providers_conform_to_protocol() -> None:
    full = FullFeatureMockProvider()
    minimal = TextOnlyMockProvider()
    assert isinstance(full, LLMProvider)
    assert isinstance(minimal, LLMProvider)
    assert full.provider_id != minimal.provider_id


@pytest.mark.asyncio
async def test_consumer_interchanges_independent_providers() -> None:
    full_response = await _run_with_any_provider(FullFeatureMockProvider(), "Explain stacks")
    text_response = await _run_with_any_provider(TextOnlyMockProvider(), "Explain stacks")

    assert full_response.provider == "mock-full"
    assert full_response.usage is not None
    assert full_response.usage.total_tokens == 15

    assert text_response.provider == "mock-text"
    assert text_response.usage is None
    assert text_response.finish_reason is FinishReason.STOP


@pytest.mark.asyncio
async def test_streaming_events_and_unsupported_stream_behavior() -> None:
    events = [
        event async for event in FullFeatureMockProvider().stream(GenerationRequest(prompt="Hi"))
    ]
    assert [e.event_type for e in events] == [
        StreamEventType.STARTED,
        StreamEventType.TEXT_DELTA,
        StreamEventType.TEXT_DELTA,
        StreamEventType.COMPLETED,
    ]
    assert "".join(e.delta or "" for e in events) == "Part 1 Part 2"
    assert events[-1].finish_reason is FinishReason.STOP

    with pytest.raises(UnsupportedCapabilityError):
        async for _ in TextOnlyMockProvider().stream(GenerationRequest(prompt="Hi")):
            pass


@pytest.mark.asyncio
async def test_structured_output_contract_and_capability_rejection() -> None:
    spec = StructuredOutputSpec(
        output_format=StructuredOutputFormat.JSON_SCHEMA,
        schema_name="StudySummary",
        json_schema={"type": "object", "properties": {"summary": {"type": "string"}}},
    )
    result = await FullFeatureMockProvider().generate_structured(
        GenerationRequest(prompt="OOP basics"), spec
    )
    assert result.output_format is StructuredOutputFormat.JSON_SCHEMA
    assert result.parsed == {"summary": "OOP basics", "schema": "StudySummary"}

    with pytest.raises(UnsupportedCapabilityError) as exc_info:
        await TextOnlyMockProvider().generate_structured(GenerationRequest(prompt="OOP"), spec)
    assert exc_info.value.category is ProviderErrorCategory.UNSUPPORTED_CAPABILITY
    assert exc_info.value.retryable is False


def test_capability_defaults_to_unknown_never_assumed_supported() -> None:
    caps = ProviderCapabilities(
        features={ProviderCapability.TEXT_GENERATION: CapabilitySupport.SUPPORTED}
    )
    assert caps.supports(ProviderCapability.TEXT_GENERATION) is True
    assert caps.support_for(ProviderCapability.STREAMING) is CapabilitySupport.UNKNOWN
    assert caps.supports(ProviderCapability.STREAMING) is False
    assert caps.supported_list() == (ProviderCapability.TEXT_GENERATION,)


def test_model_metadata_and_generation_request_validation() -> None:
    meta = FullFeatureMockProvider().get_model_metadata("custom-model")
    assert meta.model_id == "custom-model"
    assert meta.status is ModelStatus.AVAILABLE
    assert meta.context_window_tokens == 128_000

    minimal_meta = ModelMetadata(model_id="m1", provider_id="p1", display_name="Model 1")
    assert minimal_meta.context_window_tokens is None
    assert minimal_meta.status is ModelStatus.UNKNOWN

    req = GenerationRequest(
        prompt="Explain recursion",
        system_instruction="Be concise.",
        history=(ChatMessage(role=MessageRole.USER, content="Hello"),),
        config=GenerationConfig(temperature=0.3, max_output_tokens=512, top_p=0.9),
    )
    assert req.config.temperature == 0.3

    with pytest.raises(ValidationError):
        GenerationRequest(prompt="   ")
    with pytest.raises(ValidationError):
        GenerationConfig(temperature=3.0)
    with pytest.raises(ValidationError):
        GenerationConfig(top_p=0.0)
    with pytest.raises(ValidationError):
        ChatMessage(role="system", content="inject")  # type: ignore[arg-type]
    with pytest.raises(ValidationError):
        StreamEvent(event_type=StreamEventType.TEXT_DELTA, provider="p", model="m")
    with pytest.raises(ValidationError):
        StreamEvent(event_type=StreamEventType.ERROR, provider="p", model="m")
    with pytest.raises(ValidationError):
        TokenUsage(prompt_tokens=-1)


def test_provider_error_categories_and_retryable_flags() -> None:
    timeout = ProviderTimeoutError("Timed out", provider_id="mock")
    assert timeout.category is ProviderErrorCategory.TIMEOUT
    assert timeout.retryable is True
    assert timeout.status_code == 504

    rate_limit = ProviderRateLimitError("Rate limited", provider_id="mock")
    assert rate_limit.category is ProviderErrorCategory.RATE_LIMITED
    assert rate_limit.retryable is True
    assert rate_limit.status_code == 502
