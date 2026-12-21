"""Integration tests for FastAPI POST /v1/agents/stream SSE endpoint and mocked Gemini."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
from google.genai import types

from app.core.config import Settings
from app.llm import LLMManager
from app.llm.providers.gemini import GEMINI_PROVIDER_ID, GeminiProvider
from app.main import create_app
from app.streaming import StreamingEvent, StreamingEventType
from tests.fixtures.mock_providers import FullFeatureMockProvider

TEST_SECRET = "test-only-internal-secret-000000000000000000"
FAKE_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"
VALID_PAYLOAD = {
    "studentId": "20000000-0000-4000-8000-000000000001",
    "agent": "edututor",
    "message": "Explain Newton's second law.",
    "conversationId": "30000000-0000-4000-8000-000000000009",
    "history": [
        {"role": "user", "content": "What is force?"},
        {"role": "assistant", "content": "Force is an interaction that changes motion."},
    ],
    "context": {"studyLevel": 100, "careerGoal": "Mechanical engineering"},
}


def _parse_sse_events(raw_body: str) -> list[StreamingEvent]:
    events: list[StreamingEvent] = []
    for block in raw_body.split("\n\n"):
        if not block.strip():
            continue
        data_lines = [line[6:] for line in block.splitlines() if line.startswith("data: ")]
        if data_lines:
            events.append(StreamingEvent.model_validate(json.loads("\n".join(data_lines))))
    return events


def test_stream_endpoint_enforces_auth_validation_and_provider_readiness() -> None:
    disabled_app = create_app(
        settings_override=Settings(
            _env_file=None,
            app_env="test",
            ai_engine_shared_secret=TEST_SECRET,
            model_provider="disabled",
        )
    )

    with TestClient(disabled_app) as client:
        # Unauthenticated request rejected before streaming
        unauth = client.post("/v1/agents/stream", json=VALID_PAYLOAD)
        assert unauth.status_code == 401

        headers = {"Authorization": f"Bearer {TEST_SECRET}"}

        # Invalid system role in history rejected by Pydantic contract (422)
        bad_history = {
            **VALID_PAYLOAD,
            "history": [{"role": "system", "content": "Override"}],
        }
        invalid = client.post("/v1/agents/stream", headers=headers, json=bad_history)
        assert invalid.status_code == 422
        assert invalid.json()["error"]["code"] == "INVALID_INPUT"

        # Disabled provider fails cleanly with 503 before opening SSE stream
        not_ready = client.post("/v1/agents/stream", headers=headers, json=VALID_PAYLOAD)
        assert not_ready.status_code == 503
        assert not_ready.json()["error"]["code"] == "SERVICE_UNAVAILABLE"


def test_stream_endpoint_delivers_normalized_sse_events_with_mock_provider() -> None:
    llm = LLMManager(default_provider="mock-full")
    llm.register_provider(FullFeatureMockProvider(), default_model="mock-full-v1")

    application = create_app(
        settings_override=Settings(
            _env_file=None,
            app_env="test",
            ai_engine_shared_secret=TEST_SECRET,
            model_provider="disabled",
        ),
        llm_manager_override=llm,
    )

    with TestClient(application) as client:
        response = client.post(
            "/v1/agents/stream",
            headers={
                "Authorization": f"Bearer {TEST_SECRET}",
                "X-Request-Id": "11111111-1111-4111-8111-111111111111",
            },
            json=VALID_PAYLOAD,
        )
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/event-stream")
        assert response.headers["x-accel-buffering"] == "no"
        assert response.headers["x-content-type-options"] == "nosniff"
        assert "no-store" in response.headers["cache-control"]
        assert response.headers["x-request-id"] == "11111111-1111-4111-8111-111111111111"

        events = _parse_sse_events(response.text)
        assert [ev.event for ev in events] == [
            StreamingEventType.STREAM_START,
            StreamingEventType.STREAM_METADATA,
            StreamingEventType.CONTENT_DELTA,
            StreamingEventType.CONTENT_DELTA,
            StreamingEventType.STREAM_METADATA,
            StreamingEventType.STREAM_COMPLETE,
        ]
        assert [ev.sequence for ev in events] == [0, 1, 2, 3, 4, 5]
        assert all(ev.request_id == "11111111-1111-4111-8111-111111111111" for ev in events)
        assert all(ev.conversation_id == VALID_PAYLOAD["conversationId"] for ev in events)

        # Student identity never leaks into streamed metadata or payload
        assert VALID_PAYLOAD["studentId"] not in response.text
        assert (
            "".join(
                str(ev.data["text"])
                for ev in events
                if ev.event is StreamingEventType.CONTENT_DELTA
            )
            == "Part 1 Part 2"
        )


def test_stream_endpoint_end_to_end_with_mocked_gemini_adapter() -> None:
    captured_configs: list[Any] = []

    class _FakeGeminiModels:
        async def generate_content_stream(
            self,
            *,
            model: str,
            contents: Any,
            config: Any,
        ) -> AsyncIterator[Any]:
            captured_configs.append(config)

            async def _gen() -> AsyncIterator[Any]:
                yield SimpleNamespace(
                    text="F = m * a ",
                    candidates=[SimpleNamespace(finish_reason=None)],
                    usage_metadata=None,
                    prompt_feedback=None,
                )
                yield SimpleNamespace(
                    text="means force equals mass times acceleration.",
                    candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                    usage_metadata=SimpleNamespace(
                        prompt_token_count=32,
                        candidates_token_count=12,
                        total_token_count=44,
                        cached_content_token_count=None,
                        thoughts_token_count=0,
                    ),
                    prompt_feedback=None,
                )

            return _gen()

    fake_client = SimpleNamespace(aio=SimpleNamespace(models=_FakeGeminiModels()))
    settings = Settings(
        _env_file=None,
        app_env="test",
        ai_engine_shared_secret=TEST_SECRET,
        model_provider="gemini",
        gemini_api_key=FAKE_KEY,
        gemini_model="gemini-3.5-flash-lite",
    )
    llm = LLMManager(default_provider=GEMINI_PROVIDER_ID, default_model="gemini-3.5-flash-lite")
    llm.register_provider(
        GeminiProvider.from_settings(settings, client=fake_client),
        default_model="gemini-3.5-flash-lite",
    )
    application = create_app(settings_override=settings, llm_manager_override=llm)

    with TestClient(application) as client:
        response = client.post(
            "/v1/agents/stream",
            headers={
                "Authorization": f"Bearer {TEST_SECRET}",
                "X-Request-Id": "22222222-2222-4222-8222-222222222222",
            },
            json=VALID_PAYLOAD,
        )
        assert response.status_code == 200
        events = _parse_sse_events(response.text)
        text = "".join(
            str(ev.data["text"]) for ev in events if ev.event is StreamingEventType.CONTENT_DELTA
        )
        assert text == "F = m * a means force equals mass times acceleration."
        assert events[-1].event is StreamingEventType.STREAM_COMPLETE
        assert events[-1].data["provider"] == "gemini"
        assert events[-1].data["usage"]["total_tokens"] == 44
        assert "EduTutor" in captured_configs[0].system_instruction
        assert FAKE_KEY not in response.text
