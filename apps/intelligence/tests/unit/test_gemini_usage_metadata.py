"""Gemini and legacy OpenAI usage-metadata normalization tests (fully mocked)."""

from __future__ import annotations

from collections.abc import AsyncIterator
from types import SimpleNamespace
from typing import Any

import pytest
from google.genai import types

from app.core.config import Settings
from app.llm import ProviderErrorCategory
from app.llm.contracts import (
    FinishReason,
    GenerationRequest,
    StreamEventType,
    TokenUsage,
)
from app.llm.providers.gemini import GeminiProvider
from app.llm.providers.gemini.mapping import map_usage_metadata, normalize_generation_response
from app.providers.adapters.openai import OpenAIProvider as LegacyOpenAIProvider
from app.providers.adapters.openai import _extract_openai_usage

FAKE_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"


def _settings() -> Settings:
    return Settings(
        _env_file=None,
        app_env="test",
        gemini_api_key=FAKE_KEY,
        gemini_model="gemini-test-model",
    )


def _usage_namespace(
    *,
    prompt: Any = None,
    candidates: Any = None,
    total: Any = None,
    cached: Any = None,
    thoughts: Any = None,
    tool_use: Any = None,
) -> SimpleNamespace:
    return SimpleNamespace(
        prompt_token_count=prompt,
        candidates_token_count=candidates,
        total_token_count=total,
        cached_content_token_count=cached,
        thoughts_token_count=thoughts,
        tool_use_prompt_token_count=tool_use,
    )


def _chunk(
    text: str,
    *,
    prompt: Any = None,
    candidates: Any = None,
    total: Any = None,
    cached: Any = None,
    thoughts: Any = None,
    tool_use: Any = None,
    finish: Any = None,
) -> SimpleNamespace:
    return SimpleNamespace(
        text=text,
        candidates=[SimpleNamespace(finish_reason=finish)],
        usage_metadata=_usage_namespace(
            prompt=prompt,
            candidates=candidates,
            total=total,
            cached=cached,
            thoughts=thoughts,
            tool_use=tool_use,
        ),
        model_version=None,
        prompt_feedback=None,
    )


class _StreamingModels:
    def __init__(self, chunks: list[Any]) -> None:
        self.chunks = chunks
        self.calls: list[dict[str, Any]] = []

    async def generate_content_stream(self, **kwargs: Any) -> AsyncIterator[Any]:
        self.calls.append(kwargs)

        async def _iter() -> AsyncIterator[Any]:
            for chunk in self.chunks:
                if isinstance(chunk, BaseException):
                    raise chunk
                yield chunk

        return _iter()


def test_map_usage_metadata_extracts_actual_sdk_usage_fields() -> None:
    sdk_usage = types.GenerateContentResponseUsageMetadata(
        prompt_token_count=120,
        candidates_token_count=40,
        total_token_count=165,
        cached_content_token_count=20,
        thoughts_token_count=5,
        tool_use_prompt_token_count=0,
    )
    mapped = map_usage_metadata(sdk_usage)
    assert mapped == TokenUsage(
        prompt_tokens=120,
        completion_tokens=40,
        total_tokens=165,
        cached_tokens=20,
        reasoning_tokens=5,
        tool_use_prompt_tokens=0,
    )


def test_map_usage_metadata_handles_missing_and_unexpected_structures() -> None:
    assert map_usage_metadata(None) is None
    assert map_usage_metadata(_usage_namespace()) is None

    invalid = _usage_namespace(
        prompt="120",
        candidates=True,
        total=-1,
        cached=1.5,
        thoughts=[],
        tool_use=None,
    )
    assert map_usage_metadata(invalid) is None

    mapping_usage = map_usage_metadata(
        {
            "prompt_token_count": 12,
            "candidates_token_count": 3,
            "total_token_count": 15,
        }
    )
    assert mapping_usage == TokenUsage(
        prompt_tokens=12,
        completion_tokens=3,
        total_tokens=15,
    )

    partial = map_usage_metadata(_usage_namespace(prompt=120))
    assert partial == TokenUsage(prompt_tokens=120)

    contradictory = map_usage_metadata(
        _usage_namespace(prompt=10, candidates=5, total=8, cached=11)
    )
    assert contradictory == TokenUsage(prompt_tokens=10, completion_tokens=5)


def test_normalize_generation_response_preserves_usage_and_safe_thoughts_metadata() -> None:
    response = SimpleNamespace(
        text="Hello",
        candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
        usage_metadata=_usage_namespace(prompt=10, candidates=5, total=18, thoughts=3),
        model_version="gemini-test-model-001",
        prompt_feedback=None,
    )
    normalized = normalize_generation_response(response, model="gemini-test-model")
    assert normalized.finish_reason is FinishReason.STOP
    assert normalized.usage == TokenUsage(
        prompt_tokens=10,
        completion_tokens=5,
        total_tokens=18,
        reasoning_tokens=3,
    )
    assert normalized.metadata["thoughts_tokens"] == 3
    assert normalized.metadata["model_version"] == "gemini-test-model-001"

    invalid_thoughts = SimpleNamespace(
        text="Hello",
        candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
        usage_metadata=_usage_namespace(prompt=10, candidates=5, total=15, thoughts=True),
        model_version=None,
        prompt_feedback=None,
    )
    normalized_invalid = normalize_generation_response(invalid_thoughts, model="gemini-test-model")
    assert "thoughts_tokens" not in normalized_invalid.metadata
    assert normalized_invalid.usage == TokenUsage(
        prompt_tokens=10,
        completion_tokens=5,
        total_tokens=15,
    )


@pytest.mark.asyncio
async def test_gemini_stream_merges_cumulative_usage_without_double_counting() -> None:
    chunks = [
        _chunk("Part A ", prompt=10, cached=4, thoughts=0, tool_use=0),
        _chunk("Part B ", candidates=4),
        _chunk(
            "Part C",
            candidates=6,
            total=18,
            thoughts=2,
            finish=types.FinishReason.STOP,
        ),
    ]
    models = _StreamingModels(chunks)
    provider = GeminiProvider.from_settings(
        _settings(),
        client=SimpleNamespace(aio=SimpleNamespace(models=models)),
    )
    events = [event async for event in provider.stream(GenerationRequest(prompt="Greet"))]
    assert [event.event_type for event in events] == [
        StreamEventType.STARTED,
        StreamEventType.TEXT_DELTA,
        StreamEventType.TEXT_DELTA,
        StreamEventType.TEXT_DELTA,
        StreamEventType.COMPLETED,
    ]
    assert "".join(event.delta or "" for event in events) == "Part A Part B Part C"
    assert events[-1].usage == TokenUsage(
        prompt_tokens=10,
        completion_tokens=6,
        total_tokens=18,
        cached_tokens=4,
        reasoning_tokens=2,
        tool_use_prompt_tokens=0,
    )


@pytest.mark.asyncio
async def test_gemini_stream_reports_accumulated_usage_on_error_and_none_when_absent() -> None:
    chunks: list[Any] = [
        _chunk("Partial", prompt=8, candidates=2, total=10),
        TimeoutError("deadline"),
    ]
    provider = GeminiProvider.from_settings(
        _settings(),
        client=SimpleNamespace(aio=SimpleNamespace(models=_StreamingModels(chunks))),
    )
    events = [event async for event in provider.stream(GenerationRequest(prompt="Slow"))]
    assert [event.event_type for event in events] == [
        StreamEventType.STARTED,
        StreamEventType.TEXT_DELTA,
        StreamEventType.ERROR,
    ]
    assert events[-1].error_category is ProviderErrorCategory.TIMEOUT
    assert events[-1].usage == TokenUsage(prompt_tokens=8, completion_tokens=2, total_tokens=10)

    no_usage_chunks = [_chunk("Only text", finish=types.FinishReason.STOP)]
    no_usage_provider = GeminiProvider.from_settings(
        _settings(),
        client=SimpleNamespace(aio=SimpleNamespace(models=_StreamingModels(no_usage_chunks))),
    )
    no_usage_events = [
        event async for event in no_usage_provider.stream(GenerationRequest(prompt="No usage"))
    ]
    assert no_usage_events[-1].event_type is StreamEventType.COMPLETED
    assert no_usage_events[-1].usage is None


def test_legacy_openai_usage_extraction_normalizes_responses_metadata() -> None:
    usage = SimpleNamespace(
        input_tokens=100,
        output_tokens=40,
        total_tokens=140,
        input_tokens_details=SimpleNamespace(cached_tokens=25),
        output_tokens_details=SimpleNamespace(reasoning_tokens=7),
    )
    assert _extract_openai_usage(usage) == TokenUsage(
        prompt_tokens=100,
        completion_tokens=40,
        total_tokens=140,
        cached_tokens=25,
        reasoning_tokens=7,
    )
    assert _extract_openai_usage(None) is None
    assert (
        _extract_openai_usage(
            SimpleNamespace(
                input_tokens=True,
                output_tokens=-5,
                total_tokens="10",
                input_tokens_details=None,
                output_tokens_details=None,
            )
        )
        is None
    )
    assert LegacyOpenAIProvider.provider_id == "openai"
