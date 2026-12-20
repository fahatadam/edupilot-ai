"""Integration tests verifying PromptManager -> Task 05 Schemas -> LLMManager -> Providers."""

from __future__ import annotations

import json
from types import SimpleNamespace
from typing import Annotated, Any

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from google.genai import types

from app.core.config import Settings
from app.llm import (
    GenerationConfig,
    LLMManager,
    StreamEventType,
    StructuredValidationStatus,
    get_llm_manager,
)
from app.llm.providers.gemini import GEMINI_PROVIDER_ID, GeminiProvider
from app.main import create_app
from app.prompts import (
    EDUTUTOR_CONCEPT_EXPLANATION_V1,
    PromptManager,
    get_prompt_manager,
)
from tests.fixtures.mock_providers import FullFeatureMockProvider

FAKE_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"
TEST_SECRET = "test-only-internal-secret-000000000000000000"


@pytest.mark.asyncio
async def test_prompt_manager_executes_across_gemini_and_mock_providers_via_llm_manager() -> None:
    captured_gemini_calls: list[dict[str, Any]] = []

    class _FakeGeminiModels:
        async def generate_content(self, *, model: str, contents: Any, config: Any) -> Any:
            captured_gemini_calls.append({"model": model, "contents": contents, "config": config})
            if getattr(config, "response_mime_type", None) == "application/json":
                payload = json.dumps(
                    {
                        "topic": "Binary Search Trees",
                        "questions": [
                            {
                                "question": "What is the average lookup complexity of a balanced BST?",
                                "options": ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
                                "correct_option": "O(log n)",
                                "explanation": "Each comparison halves the remaining subtree.",
                            }
                        ],
                    }
                )
            else:
                payload = "Newton's second law states that F = m * a."
            return SimpleNamespace(
                text=payload,
                candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                usage_metadata=SimpleNamespace(
                    prompt_token_count=28,
                    candidates_token_count=16,
                    total_token_count=44,
                    cached_content_token_count=None,
                    thoughts_token_count=0,
                ),
                model_version=f"{model}-001",
                prompt_feedback=None,
            )

    fake_gemini_client = SimpleNamespace(aio=SimpleNamespace(models=_FakeGeminiModels()))
    gemini_settings = Settings(
        _env_file=None,
        app_env="test",
        gemini_api_key=FAKE_KEY,
        gemini_model="gemini-3.5-flash-lite",
    )

    llm_manager = LLMManager(default_provider=GEMINI_PROVIDER_ID)
    llm_manager.register_provider(
        GeminiProvider.from_settings(gemini_settings, client=fake_gemini_client),
        default_model="gemini-3.5-flash-lite",
    )
    llm_manager.register_provider(FullFeatureMockProvider(), default_model="mock-full-v1")
    await llm_manager.startup()

    prompts = PromptManager()

    # 1. Text generation via Gemini adapter preserves trusted system instruction & task config
    gemini_res = await prompts.generate(
        llm_manager,
        "edututor.concept_explanation",
        variables={
            "question": "Explain Newton's second law using a simple example.",
            "study_level": 100,
        },
        request_id="req-prompt-gemini-1",
    )
    assert gemini_res.provider == "gemini"
    assert gemini_res.request_id == "req-prompt-gemini-1"
    assert "F = m * a" in gemini_res.content
    assert len(captured_gemini_calls) == 1
    sent_cfg = captured_gemini_calls[0]["config"]
    assert sent_cfg.system_instruction == EDUTUTOR_CONCEPT_EXPLANATION_V1.system_instruction
    assert sent_cfg.temperature == 0.4
    assert sent_cfg.max_output_tokens == 1_536

    # 2. Same prompt template rendered & executed cleanly against mock provider + config_override
    mock_res = await prompts.generate(
        llm_manager,
        "edututor.concept_explanation",
        variables={"question": "Explain Newton's second law."},
        provider_id="mock-full",
        config_override=GenerationConfig(temperature=0.1),
    )
    assert mock_res.provider == "mock-full"
    assert "Explain Newton's second law." in mock_res.content

    # 3. Streaming via PromptManager -> LLMManager -> FullFeatureMockProvider
    events = [
        ev
        async for ev in prompts.stream(
            llm_manager,
            "academy.learning_summary",
            variables={"source_material": "Stacks follow LIFO ordering."},
            provider_id="mock-full",
        )
    ]
    assert events[0].event_type is StreamEventType.STARTED
    assert events[-1].event_type is StreamEventType.COMPLETED

    # 4. Task-specific structured quiz prompt via GeminiProvider validates against JSON Schema
    quiz_res = await prompts.generate_structured(
        llm_manager,
        "assessment.quiz_generation",
        variables={"topic": "Binary Search Trees", "question_count": 1},
        provider_id="gemini",
    )
    assert quiz_res.validation_status is StructuredValidationStatus.VALIDATED
    assert quiz_res.schema_name == "PracticeQuiz"
    assert isinstance(quiz_res.parsed, dict)
    assert quiz_res.parsed["topic"] == "Binary Search Trees"


def test_fastapi_di_and_prompt_error_envelope_handling() -> None:
    llm_manager = LLMManager(default_provider="mock-full")
    llm_manager.register_provider(FullFeatureMockProvider())

    test_settings = Settings(
        _env_file=None,
        app_env="test",
        ai_engine_shared_secret=TEST_SECRET,
        model_provider="disabled",
    )
    application = create_app(
        settings_override=test_settings,
        llm_manager_override=llm_manager,
    )

    @application.post("/_test/prompts/{prompt_id}")
    async def run_prompt(
        prompt_id: str,
        payload: dict[str, Any],
        prompts: Annotated[PromptManager, Depends(get_prompt_manager)],
        llm: Annotated[LLMManager, Depends(get_llm_manager)],
        version: str | None = None,
    ) -> dict[str, str]:
        result = await prompts.generate(
            llm,
            prompt_id,
            variables=payload,
            version=version,
        )
        return {"provider": result.provider, "content": result.content}

    with TestClient(application) as client:
        ok = client.post(
            "/_test/prompts/edututor.concept_explanation",
            json={"question": "What is polymorphism?"},
        )
        assert ok.status_code == 200
        assert "What is polymorphism?" in ok.json()["content"]

        missing_var = client.post(
            "/_test/prompts/edututor.concept_explanation",
            json={"study_level": 200},
        )
        assert missing_var.status_code == 400
        assert missing_var.json()["error"]["code"] == "INVALID_PROMPT_VARIABLES"

        unknown_prompt = client.post(
            "/_test/prompts/nonexistent.prompt",
            json={"question": "Hi"},
        )
        assert unknown_prompt.status_code == 404
        assert unknown_prompt.json()["error"]["code"] == "PROMPT_NOT_FOUND"

        unknown_ver = client.post(
            "/_test/prompts/edututor.concept_explanation?version=9.0.0",
            json={"question": "Hi"},
        )
        assert unknown_ver.status_code == 404
        assert unknown_ver.json()["error"]["code"] == "PROMPT_VERSION_UNAVAILABLE"
