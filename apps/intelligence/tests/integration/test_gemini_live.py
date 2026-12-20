"""Opt-in live integration tests against the real Google Gemini API.

These tests are SKIPPED during normal pytest runs unless explicitly enabled:
    RUN_LIVE_GEMINI_TESTS=1 GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.5-flash \
        pytest apps/intelligence/tests/integration/test_gemini_live.py -v

Never commit real credentials or send student personal data in these tests.
"""

from __future__ import annotations

import os

import pytest

from app.core.config import get_settings
from app.llm import (
    GenerationConfig,
    GenerationRequest,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputSpec,
    build_llm_manager,
)
from app.llm.providers.gemini import GEMINI_PROVIDER_ID, GeminiProvider


def _live_gemini_enabled() -> bool:
    if os.getenv("RUN_LIVE_GEMINI_TESTS") != "1":
        return False
    if os.getenv("GEMINI_API_KEY"):
        return True
    try:
        key = get_settings().gemini_api_key
        return bool(key and key.get_secret_value().strip())
    except RuntimeError:
        return False


pytestmark = pytest.mark.skipif(
    not _live_gemini_enabled(),
    reason="Opt-in live Gemini tests require RUN_LIVE_GEMINI_TESTS=1 and GEMINI_API_KEY.",
)


@pytest.mark.asyncio
async def test_live_gemini_text_generation_and_system_instruction() -> None:
    get_settings.cache_clear()
    provider = GeminiProvider.from_settings(get_settings())
    result = await provider.generate(
        GenerationRequest(
            prompt="Reply with the single word: OK",
            system_instruction="Follow user formatting instructions concisely.",
            config=GenerationConfig(temperature=0.0, max_output_tokens=64),
        )
    )
    assert result.provider == "gemini"
    assert result.content.strip()
    assert result.model


@pytest.mark.asyncio
async def test_live_gemini_streaming() -> None:
    get_settings.cache_clear()
    provider = GeminiProvider.from_settings(get_settings())
    events = [
        event
        async for event in provider.stream(
            GenerationRequest(
                prompt="Count from 1 to 3 separated by spaces.",
                config=GenerationConfig(temperature=0.0, max_output_tokens=64),
            )
        )
    ]
    assert events[0].event_type is StreamEventType.STARTED
    assert events[-1].event_type is StreamEventType.COMPLETED
    assert any(event.event_type is StreamEventType.TEXT_DELTA for event in events)


@pytest.mark.asyncio
async def test_live_gemini_structured_output() -> None:
    get_settings.cache_clear()
    provider = GeminiProvider.from_settings(get_settings())
    result = await provider.generate_structured(
        GenerationRequest(
            prompt="Return a JSON object with key status set to ok.",
            config=GenerationConfig(temperature=0.0, max_output_tokens=128),
        ),
        StructuredOutputSpec(
            output_format=StructuredOutputFormat.JSON_SCHEMA,
            schema_name="HealthPing",
            json_schema={
                "type": "object",
                "properties": {"status": {"type": "string"}},
                "required": ["status"],
            },
        ),
    )
    assert isinstance(result.parsed, dict)
    assert "status" in result.parsed


@pytest.mark.asyncio
async def test_live_gemini_via_centralized_llm_manager() -> None:
    get_settings.cache_clear()
    settings = get_settings().model_copy(update={"model_provider": "gemini"})
    manager = build_llm_manager(settings)
    await manager.startup(strict=True)
    try:
        assert manager.is_provider_ready(GEMINI_PROVIDER_ID) is True
        result = await manager.generate(
            GenerationRequest(
                prompt="Reply with the single word: READY",
                config=GenerationConfig(temperature=0.0, max_output_tokens=32),
            )
        )
        assert result.provider == GEMINI_PROVIDER_ID
        assert result.content.strip()
    finally:
        await manager.shutdown()
