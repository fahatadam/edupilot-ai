"""Integration tests for Tool Calling, Gemini Adapter, Streaming, and Structured Output."""

from __future__ import annotations

from collections.abc import AsyncIterator
from types import SimpleNamespace
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from google.genai import types

from app.conversation import ConversationManager
from app.core.config import Settings
from app.llm import (
    CapabilitySupport,
    FinishReason,
    GenerationRequest,
    GenerationResponse,
    LLMManager,
    ProviderCapabilities,
    ProviderCapability,
    StreamEvent,
    StreamEventType,
    ToolCallRequest,
    ToolChoiceMode,
    UnsupportedCapabilityError,
)
from app.llm.providers.gemini import GEMINI_PROVIDER_ID, GeminiProvider
from app.main import create_app
from app.prompts import PromptManager
from app.streaming import StreamingEventType, StreamingManager
from app.tools import (
    ToolAuthorizationContext,
    ToolCategory,
    ToolClassification,
    ToolDefinition,
    ToolLoopLimitError,
    ToolManager,
    ToolWorkflowStatus,
)
from tests.fixtures.mock_providers import FullFeatureMockProvider, TextOnlyMockProvider

FAKE_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"
TEST_SECRET = "test-only-internal-secret-000000000000000000"
STUDENT_ID = UUID("20000000-0000-4000-8000-000000000001")


@pytest.mark.asyncio
async def test_end_to_end_gemini_tool_calling_workflow_and_approval_pause() -> None:
    """Verify PromptManager + ConversationManager + LLMManager + Gemini + ToolManager."""
    captured_requests: list[dict[str, Any]] = []
    call_counter = 0

    class _FakeGeminiModels:
        async def generate_content(self, *, model: str, contents: Any, config: Any) -> Any:
            nonlocal call_counter
            call_counter += 1
            captured_requests.append({"model": model, "contents": contents, "config": config})
            if call_counter == 1:
                return SimpleNamespace(
                    text=None,
                    function_calls=[
                        SimpleNamespace(
                            id="gem_call_1",
                            name="get_learning_progress",
                            args={"course_code": "CS201"},
                        )
                    ],
                    candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                    usage_metadata=SimpleNamespace(
                        prompt_token_count=24,
                        candidates_token_count=8,
                        total_token_count=32,
                        cached_content_token_count=None,
                        thoughts_token_count=0,
                    ),
                    model_version=f"{model}-001",
                    prompt_feedback=None,
                )
            return SimpleNamespace(
                text="You have completed 85% of CS201!",
                function_calls=[],
                candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                usage_metadata=SimpleNamespace(
                    prompt_token_count=40,
                    candidates_token_count=12,
                    total_token_count=52,
                    cached_content_token_count=None,
                    thoughts_token_count=0,
                ),
                model_version=f"{model}-001",
                prompt_feedback=None,
            )

    fake_client = SimpleNamespace(aio=SimpleNamespace(models=_FakeGeminiModels()))
    settings = Settings(
        _env_file=None,
        app_env="test",
        gemini_api_key=FAKE_KEY,
        gemini_model="gemini-3.5-flash-lite",
    )

    llm = LLMManager(default_provider=GEMINI_PROVIDER_ID)
    llm.register_provider(
        GeminiProvider.from_settings(settings, client=fake_client),
        default_model="gemini-3.5-flash-lite",
    )
    llm.register_provider(TextOnlyMockProvider())
    await llm.startup()

    tool_mgr = ToolManager()
    tool_mgr.register_tool(
        ToolDefinition(
            tool_id="academy.get_learning_progress",
            name="get_learning_progress",
            description="Retrieve student learning progress for a course.",
            category=ToolCategory.LEARNING_PROGRESS,
            parameters_schema={
                "type": "object",
                "properties": {"course_code": {"type": "string"}},
                "required": ["course_code"],
            },
            classification=ToolClassification.READ_ONLY,
            required_scopes=frozenset({"progress:read"}),
            allowed_features=frozenset({"edututor"}),
        ),
        handler=lambda args, ctx: {"course_code": args["course_code"], "completion_pct": 85},
    )

    prompts = PromptManager()
    conv = ConversationManager()
    prepared = conv.prepare_prompt_context(
        prompts,
        "edututor.concept_explanation",
        variables={"question": "How am I doing in CS201?"},
        conversation_id="conv-tool-1",
        llm_manager=llm,
    )
    initial_req = prepared.generation_request.model_copy(
        update={"tool_choice": ToolChoiceMode.AUTO}
    )

    # Unsupported tool calling on TextOnlyMockProvider fails explicitly
    with pytest.raises(UnsupportedCapabilityError):
        await tool_mgr.run_workflow(
            llm,
            initial_req,
            context=ToolAuthorizationContext(
                authenticated_student_id=STUDENT_ID,
                scopes=frozenset({"progress:read"}),
                feature="edututor",
            ),
            provider_id="mock-text",
        )

    # Full 2-cycle Gemini workflow: tool_call -> validated execution -> final text response
    workflow = await tool_mgr.run_workflow(
        llm,
        initial_req,
        context=ToolAuthorizationContext(
            authenticated_student_id=STUDENT_ID,
            scopes=frozenset({"progress:read"}),
            feature="edututor",
        ),
    )

    assert workflow.status is ToolWorkflowStatus.COMPLETED
    assert workflow.cycles_used == 2
    assert len(workflow.tool_results) == 1
    assert workflow.tool_results[0].data == {"course_code": "CS201", "completion_pct": 85}
    assert workflow.final_response.content == "You have completed 85% of CS201!"

    # Verify Gemini SDK received FunctionDeclaration + ToolConfig on cycle 1 and FunctionResponse on cycle 2
    first_cfg = captured_requests[0]["config"]
    assert first_cfg.tools is not None
    assert first_cfg.tools[0].function_declarations[0].name == "get_learning_progress"
    assert (
        first_cfg.tool_config.function_calling_config.mode == types.FunctionCallingConfigMode.AUTO
    )
    second_contents = captured_requests[1]["contents"]
    assert any(
        part.function_response is not None
        and part.function_response.name == "get_learning_progress"
        for content in second_contents
        for part in (content.parts or [])
    )


@pytest.mark.asyncio
async def test_tool_workflow_pauses_for_sensitive_approval_and_enforces_loop_limits() -> None:
    class _LoopingToolProvider(FullFeatureMockProvider):
        def __init__(self) -> None:
            super().__init__()
            self._counter = 0
            self._capabilities = ProviderCapabilities(
                features={
                    **self._capabilities.features,
                    ProviderCapability.TOOL_CALLING: CapabilitySupport.SUPPORTED,
                }
            )

        @property
        def provider_id(self) -> str:
            return "looping-tool"

        async def generate(self, request: GenerationRequest) -> GenerationResponse:
            self._counter += 1
            return GenerationResponse(
                content="",
                provider=self.provider_id,
                model="mock-full-v1",
                finish_reason=FinishReason.TOOL_CALL,
                tool_calls=(
                    ToolCallRequest(
                        tool_call_id=f"call_sensitive_{self._counter}",
                        tool_name="update_profile_note",
                        arguments={"note": "Focus on algorithms"},
                    ),
                ),
            )

    llm = LLMManager(default_provider="looping-tool")
    llm.register_provider(_LoopingToolProvider())
    await llm.startup()

    executed_count = 0

    def _sensitive_handler(args: dict[str, Any], ctx: ToolAuthorizationContext) -> dict[str, Any]:
        nonlocal executed_count
        executed_count += 1
        return {"saved": True}

    tool_mgr = ToolManager(max_cycles=2)
    tool_mgr.register_tool(
        ToolDefinition(
            tool_id="account.update_profile_note",
            name="update_profile_note",
            description="Save a study preference note.",
            category=ToolCategory.ACCOUNT,
            parameters_schema={
                "type": "object",
                "properties": {"note": {"type": "string"}},
                "required": ["note"],
            },
            classification=ToolClassification.SENSITIVE,
            allowed_features=frozenset({"mentor"}),
        ),
        handler=_sensitive_handler,
    )

    # Without approval, workflow pauses cleanly at AWAITING_APPROVAL without executing handler
    paused = await tool_mgr.run_workflow(
        llm,
        GenerationRequest(prompt="Save my note"),
        context=ToolAuthorizationContext(
            authenticated_student_id=STUDENT_ID,
            feature="mentor",
        ),
    )
    assert paused.status is ToolWorkflowStatus.AWAITING_APPROVAL
    assert len(paused.pending_approvals) == 1
    assert executed_count == 0

    # With approval on an infinitely looping provider, ToolLoopLimitError halts safely
    with pytest.raises(ToolLoopLimitError, match="maximum interaction cycles"):
        await tool_mgr.run_workflow(
            llm,
            GenerationRequest(prompt="Loop forever"),
            context=ToolAuthorizationContext(
                authenticated_student_id=STUDENT_ID,
                feature="mentor",
                approved_call_ids=frozenset({"call_sensitive_2", "call_sensitive_3"}),
            ),
        )


@pytest.mark.asyncio
async def test_streaming_manager_normalizes_tool_call_ready_events() -> None:
    class _StreamingToolProvider(FullFeatureMockProvider):
        @property
        def provider_id(self) -> str:
            return "stream-tool"

        async def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
            yield StreamEvent(
                event_type=StreamEventType.STARTED,
                provider=self.provider_id,
                model="mock-v1",
            )
            yield StreamEvent(
                event_type=StreamEventType.TOOL_CALL,
                provider=self.provider_id,
                model="mock-v1",
                tool_calls=(
                    ToolCallRequest(
                        tool_call_id="stream_tc_1",
                        tool_name="get_learning_progress",
                        arguments={"course_code": "MATH101"},
                    ),
                ),
            )
            yield StreamEvent(
                event_type=StreamEventType.COMPLETED,
                provider=self.provider_id,
                model="mock-v1",
                finish_reason=FinishReason.TOOL_CALL,
            )

    llm = LLMManager(default_provider="stream-tool")
    llm.register_provider(_StreamingToolProvider())
    await llm.startup()

    events = [
        ev
        async for ev in StreamingManager().stream_request(
            llm,
            GenerationRequest(prompt="Check MATH101"),
            request_id="req-stream-tc-1",
        )
    ]
    assert [ev.event for ev in events] == [
        StreamingEventType.STREAM_START,
        StreamingEventType.TOOL_CALL_READY,
        StreamingEventType.STREAM_COMPLETE,
    ]
    assert events[1].data["tool_name"] == "get_learning_progress"
    assert events[1].data["arguments"] == {"course_code": "MATH101"}


def test_fastapi_lifespan_attaches_tool_and_structured_managers() -> None:
    application = create_app(
        settings_override=Settings(
            _env_file=None,
            app_env="test",
            ai_engine_shared_secret=TEST_SECRET,
            model_provider="disabled",
        )
    )
    with TestClient(application):
        assert hasattr(application.state, "tool_manager")
        assert hasattr(application.state, "structured_output_manager")
