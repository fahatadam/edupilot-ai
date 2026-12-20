"""FastAPI lifespan and dependency-injection integration tests for LLMManager."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.llm import (
    GenerationRequest,
    LLMManager,
    ProviderState,
    StructuredOutputFormat,
    StructuredOutputSpec,
    get_llm_manager,
)
from app.llm.providers.gemini import GEMINI_PROVIDER_ID
from app.main import create_app
from tests.fixtures.mock_providers import FullFeatureMockProvider, TextOnlyMockProvider

TEST_SECRET = "test-only-internal-secret-000000000000000000"


def test_fastapi_lifespan_initializes_shares_and_shuts_down_llm_manager() -> None:
    shutdown_events: list[str] = []

    custom_manager = LLMManager(default_provider="mock-full")
    custom_manager.register_provider(
        FullFeatureMockProvider(),
        shutdown_hook=lambda: shutdown_events.append("closed:mock-full"),
    )
    custom_manager.register_provider(
        TextOnlyMockProvider(),
        shutdown_hook=lambda: shutdown_events.append("closed:mock-text"),
    )

    test_settings = Settings(
        _env_file=None,
        app_env="test",
        ai_engine_shared_secret=TEST_SECRET,
        model_provider="disabled",
    )
    application = create_app(
        settings_override=test_settings,
        llm_manager_override=custom_manager,
    )

    @application.get("/_test/consumer-a")
    async def consumer_a(
        llm: Annotated[LLMManager, Depends(get_llm_manager)],
    ) -> dict[str, object]:
        result = await llm.generate(GenerationRequest(prompt="From consumer A"))
        return {
            "manager_id": id(llm),
            "provider": result.provider,
            "content": result.content,
        }

    @application.get("/_test/consumer-b")
    async def consumer_b(
        llm: Annotated[LLMManager, Depends(get_llm_manager)],
        provider: str = "mock-text",
        structured: bool = False,
    ) -> dict[str, object]:
        if structured:
            res = await llm.generate_structured(
                GenerationRequest(prompt="Structured B"),
                StructuredOutputSpec(output_format=StructuredOutputFormat.JSON_OBJECT),
                provider_id=provider,
            )
            return {"manager_id": id(llm), "provider": res.provider, "parsed": res.parsed}
        result = await llm.generate(
            GenerationRequest(prompt="From consumer B"),
            provider_id=provider,
        )
        return {
            "manager_id": id(llm),
            "provider": result.provider,
            "content": result.content,
        }

    assert custom_manager.is_started is False

    with TestClient(application) as client:
        assert custom_manager.is_started is True
        assert application.state.llm_manager is custom_manager
        assert custom_manager.list_ready_providers() == ("mock-full", "mock-text")

        res_a = client.get("/_test/consumer-a")
        res_b = client.get("/_test/consumer-b")
        assert res_a.status_code == 200
        assert res_b.status_code == 200
        assert res_a.json()["manager_id"] == res_b.json()["manager_id"]
        assert res_a.json()["provider"] == "mock-full"
        assert res_b.json()["provider"] == "mock-text"

        # Unsupported capability surfaces sanitized 400 error envelope
        unsupported = client.get("/_test/consumer-b?provider=mock-text&structured=true")
        assert unsupported.status_code == 400
        assert unsupported.json()["error"]["code"] == "UNSUPPORTED_CAPABILITY"

    # Exiting lifespan shuts down providers deterministically
    assert custom_manager.is_started is False
    assert custom_manager.list_ready_providers() == ()
    assert shutdown_events == ["closed:mock-text", "closed:mock-full"]


def test_fastapi_lifespan_handles_unconfigured_gemini_gracefully_without_crashing_boot() -> None:
    misconfigured_settings = Settings(
        _env_file=None,
        app_env="test",
        ai_engine_shared_secret=TEST_SECRET,
        model_provider="gemini",
        gemini_api_key=None,
        gemini_model=None,
    )
    application = create_app(settings_override=misconfigured_settings)

    @application.get("/_test/try-generate")
    async def try_generate(
        llm: Annotated[LLMManager, Depends(get_llm_manager)],
    ) -> dict[str, str]:
        res = await llm.generate(GenerationRequest(prompt="Should fail closed"))
        return {"content": res.content}

    with TestClient(application) as client:
        # Liveness probe stays healthy even when Gemini credentials are missing
        health = client.get("/health")
        assert health.status_code == 200

        manager: LLMManager = application.state.llm_manager
        assert manager.get_provider_state(GEMINI_PROVIDER_ID) is ProviderState.FAILED
        assert manager.is_provider_ready(GEMINI_PROVIDER_ID) is False

        # Generation fails closed with sanitized 503 PROVIDER_NOT_CONFIGURED
        gen = client.get("/_test/try-generate")
        assert gen.status_code == 503
        assert gen.json()["error"]["code"] == "PROVIDER_NOT_CONFIGURED"
