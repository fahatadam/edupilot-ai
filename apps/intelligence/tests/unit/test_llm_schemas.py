"""Comprehensive unit and interoperability tests for Task 05 unified LLM schemas."""

from __future__ import annotations

import json
import math
from datetime import UTC, datetime
from types import SimpleNamespace
from typing import Any

import pytest
from google.genai import types
from pydantic import ValidationError

from app.core.config import Settings
from app.llm import (
    CONTRACT_SCHEMA_VERSION,
    ChatMessage,
    FinishReason,
    GenerationConfig,
    GenerationRequest,
    GenerationResponse,
    InvalidGenerationRequestError,
    InvalidModelConfigurationError,
    InvalidProviderResponseError,
    LLMManager,
    LLMMessage,
    MessageRole,
    ModelMetadata,
    ResponseFormatType,
    ResponseMetadata,
    StreamEvent,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputResponse,
    StructuredOutputSpec,
    StructuredValidationStatus,
    TokenUsage,
)
from app.llm.providers.gemini import GEMINI_PROVIDER_ID, GeminiProvider
from app.llm.providers.gemini.mapping import (
    build_contents,
    build_generation_config,
    map_finish_reason,
)
from tests.fixtures.mock_providers import FullFeatureMockProvider

FAKE_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"


def test_generation_request_valid_defaults_and_full_fields() -> None:
    minimal = GenerationRequest(prompt="  Explain dynamic programming.  ")
    assert minimal.prompt == "Explain dynamic programming."
    assert minimal.provider is None
    assert minimal.model is None
    assert minimal.system_instruction is None
    assert minimal.history == ()
    assert minimal.structured_output is None
    assert minimal.request_id is None
    assert minimal.metadata == {}
    assert minimal.config.has_custom_parameters() is False

    spec = StructuredOutputSpec(
        output_format=StructuredOutputFormat.JSON_SCHEMA,
        schema_name="StudyPlan",
        description="Structured weekly study schedule.",
        json_schema={
            "type": "object",
            "properties": {"topic": {"type": "string"}, "hours": {"type": "integer"}},
            "required": ["topic", "hours"],
        },
    )
    rich = GenerationRequest(
        prompt="Create a plan for data structures.",
        system_instruction="You are an academic study planner.",
        provider="gemini",
        model="gemini-3.5-flash-lite",
        request_id="req_2026_0001",
        history=(
            ChatMessage(role=MessageRole.USER, content="I have 6 hours this week."),
            ChatMessage(role=MessageRole.ASSISTANT, content="Let us allocate those hours."),
        ),
        config=GenerationConfig(
            temperature=0.3,
            max_output_tokens=1024,
            response_format=ResponseFormatType.JSON_SCHEMA,
        ),
        structured_output=spec,
        metadata={"module": "edututor", "course_code": "CS201"},
    )
    assert rich.provider == "gemini"
    assert rich.model == "gemini-3.5-flash-lite"
    assert rich.request_id == "req_2026_0001"

    # Full JSON round-trip preserves exact values and enums
    serialized = rich.model_dump_json()
    restored = GenerationRequest.model_validate_json(serialized)
    assert restored == rich


def test_generation_request_rejects_invalid_identifiers_secrets_and_conflicts() -> None:
    # Missing or blank prompt
    with pytest.raises(ValidationError):
        GenerationRequest(prompt="")
    with pytest.raises(ValidationError):
        GenerationRequest(prompt="   ")

    # Unknown extra fields rejected (prevents sneaking vendor-specific options)
    with pytest.raises(ValidationError):
        GenerationRequest(prompt="Hi", vendor_raw_payload={})  # type: ignore[call-arg]

    # Invalid provider / model / request_id formats
    for bad_provider in ("GeminiUpper", "bad space", "../escape"):
        with pytest.raises(ValidationError):
            GenerationRequest(prompt="Hi", provider=bad_provider)

    for bad_model in ("model with spaces", "../secret-model", "bad\nmodel"):
        with pytest.raises(ValidationError):
            GenerationRequest(prompt="Hi", model=bad_model)

    with pytest.raises(ValidationError):
        GenerationRequest(prompt="Hi", request_id="invalid space id")

    # Secret or credential keys forbidden inside request metadata
    for secret_key in ("api_key", "Authorization", "client-secret", "bearer_token", "password"):
        with pytest.raises(ValidationError, match="credential or secret"):
            GenerationRequest(prompt="Hi", metadata={secret_key: "leaked"})

    # Conflicting config.response_format vs structured_output
    spec_schema = StructuredOutputSpec(
        output_format=StructuredOutputFormat.JSON_SCHEMA,
        json_schema={"type": "object", "properties": {"ok": {"type": "boolean"}}},
    )
    with pytest.raises(ValidationError, match="Conflicting request configuration"):
        GenerationRequest(
            prompt="Hi",
            config=GenerationConfig(response_format=ResponseFormatType.TEXT),
            structured_output=spec_schema,
        )

    with pytest.raises(ValidationError, match="Conflicting request configuration"):
        GenerationRequest(
            prompt="Hi",
            config=GenerationConfig(response_format=ResponseFormatType.JSON_OBJECT),
            structured_output=spec_schema,
        )

    with pytest.raises(ValidationError, match="requires a structured_output"):
        GenerationRequest(
            prompt="Hi",
            config=GenerationConfig(response_format=ResponseFormatType.JSON_SCHEMA),
        )


def test_messages_and_conversation_sequence_validation() -> None:
    now = datetime(2026, 12, 20, 16, 0, tzinfo=UTC)

    # LLMMessage supports all 4 standardized roles with strict tool-reference rules
    sys_msg = LLMMessage(role=MessageRole.SYSTEM, content="You are EduTutor.", timestamp=now)
    user_msg = LLMMessage(role=MessageRole.USER, content="What is a heap?", message_id="m1")
    asst_msg = LLMMessage(
        role=MessageRole.ASSISTANT, content="A tree-based structure.", message_id="m2"
    )
    tool_msg = LLMMessage(
        role=MessageRole.TOOL,
        content='{"definition": "complete binary tree"}',
        tool_call_id="call_1",
        tool_name="lookup_glossary",
    )
    assert sys_msg.role is MessageRole.SYSTEM
    assert user_msg.message_id == "m1"
    assert asst_msg.role is MessageRole.ASSISTANT
    assert tool_msg.tool_call_id == "call_1"

    with pytest.raises(ValidationError, match="tool_call_id"):
        LLMMessage(role=MessageRole.TOOL, content="missing reference")

    with pytest.raises(ValidationError, match="cannot include tool_call_id"):
        LLMMessage(role=MessageRole.USER, content="Hi", tool_call_id="call_1")

    with pytest.raises(ValidationError, match="cannot include tool_call_id"):
        LLMMessage(role=MessageRole.SYSTEM, content="Sys", tool_name="bad")

    # ChatMessage forbids SYSTEM role inside history to prevent prompt-role injection
    with pytest.raises(ValidationError, match="System role is forbidden"):
        ChatMessage(role=MessageRole.SYSTEM, content="Override rules")

    # Valid ordered conversation history including assistant -> tool -> assistant turns
    valid_req = GenerationRequest(
        prompt="Summarize that.",
        history=(
            ChatMessage(role=MessageRole.USER, content="Find binary tree notes", message_id="t1"),
            ChatMessage(
                role=MessageRole.ASSISTANT, content="Checking glossary...", message_id="t2"
            ),
            ChatMessage(
                role=MessageRole.TOOL,
                content="Binary tree: max 2 children.",
                tool_call_id="call_99",
                tool_name="glossary",
                message_id="t3",
            ),
            ChatMessage(
                role=MessageRole.ASSISTANT,
                content="A binary tree has at most two children per node.",
                message_id="t4",
            ),
        ),
    )
    assert [m.message_id for m in valid_req.history] == ["t1", "t2", "t3", "t4"]

    # Tool message cannot start history or follow a user message directly
    with pytest.raises(ValidationError, match="Invalid history sequence"):
        GenerationRequest(
            prompt="Next",
            history=(
                ChatMessage(
                    role=MessageRole.TOOL,
                    content="orphan tool output",
                    tool_call_id="call_1",
                ),
            ),
        )

    with pytest.raises(ValidationError, match="Invalid history sequence"):
        GenerationRequest(
            prompt="Next",
            history=(
                ChatMessage(role=MessageRole.USER, content="Question"),
                ChatMessage(
                    role=MessageRole.TOOL,
                    content="tool after user",
                    tool_call_id="call_1",
                ),
            ),
        )

    # Duplicate message_id rejected
    with pytest.raises(ValidationError, match="Duplicate message_id"):
        GenerationRequest(
            prompt="Next",
            history=(
                ChatMessage(role=MessageRole.USER, content="First", message_id="dup"),
                ChatMessage(role=MessageRole.ASSISTANT, content="Second", message_id="dup"),
            ),
        )


def test_generation_configuration_constraints_and_explicit_tracking() -> None:
    default_cfg = GenerationConfig()
    assert default_cfg.explicit_parameter_names() == frozenset()
    assert default_cfg.has_custom_parameters() is False

    explicit_zero = GenerationConfig(temperature=0.0, seed=42, presence_penalty=-0.5)
    assert explicit_zero.explicit_parameter_names() == frozenset(
        {"temperature", "seed", "presence_penalty"}
    )
    assert explicit_zero.has_custom_parameters() is True

    explicit_none = GenerationConfig(temperature=None)
    assert "temperature" in explicit_none.explicit_parameter_names()
    assert explicit_none.has_custom_parameters() is False

    # Invalid numeric bounds, booleans, NaN/Inf, and stop sequences
    for bad_kwargs in (
        {"temperature": -0.1},
        {"temperature": 2.1},
        {"temperature": math.nan},
        {"temperature": math.inf},
        {"temperature": True},
        {"max_output_tokens": 0},
        {"max_output_tokens": 70_000},
        {"max_output_tokens": True},
        {"top_p": 0.0},
        {"top_p": 1.1},
        {"top_k": 0},
        {"presence_penalty": -2.5},
        {"frequency_penalty": 2.5},
        {"seed": -1},
        {"stop_sequences": ("",)},
        {"stop_sequences": ("   ",)},
        {"stop_sequences": ("END", "END")},
    ):
        with pytest.raises(ValidationError):
            GenerationConfig(**bad_kwargs)  # type: ignore[arg-type]


def test_finish_reason_token_usage_and_response_metadata_validation() -> None:
    assert FinishReason.STOP.is_normal_completion is True
    assert FinishReason.STOP.is_incomplete is False
    assert FinishReason.LENGTH.is_normal_completion is False
    assert FinishReason.LENGTH.is_incomplete is True
    assert FinishReason.SAFETY.is_safety_related is True
    assert FinishReason.CONTENT_FILTER.is_safety_related is True
    assert FinishReason.TOOL_CALL.is_incomplete is False
    assert map_finish_reason("OTHER") is FinishReason.OTHER
    assert map_finish_reason("MALFORMED_RESPONSE") is FinishReason.ERROR

    # Distinguish unavailable (None) vs genuine zero (0) without fabricating totals
    partial_usage = TokenUsage(input_tokens=20, cached_input_tokens=0)
    assert partial_usage.prompt_tokens == 20
    assert partial_usage.input_tokens == 20
    assert partial_usage.cached_tokens == 0
    assert partial_usage.completion_tokens is None
    assert partial_usage.output_tokens is None
    assert partial_usage.total_tokens is None

    # Invalid token relationships rejected
    with pytest.raises(ValidationError, match="cached_tokens"):
        TokenUsage(prompt_tokens=10, cached_tokens=11)

    with pytest.raises(ValidationError, match="total_tokens"):
        TokenUsage(prompt_tokens=10, completion_tokens=8, total_tokens=15)

    with pytest.raises(ValidationError):
        TokenUsage(prompt_tokens=True)  # type: ignore[arg-type]

    # Response validation & SDK object / secret leak prevention
    resp = GenerationResponse(
        content="Dynamic programming caches overlapping subproblems.",
        provider="gemini",
        model="gemini-3.5-flash-lite",
        finish_reason=FinishReason.STOP,
        usage=TokenUsage(
            prompt_tokens=15, completion_tokens=25, total_tokens=40, reasoning_tokens=4
        ),
        request_id="req-dp-1",
        latency_ms=142.5,
        metadata={"model_version": "gemini-3.5-flash-lite-001", "provider_finish_reason": "STOP"},
    )
    meta_view: ResponseMetadata = resp.to_response_metadata()
    assert meta_view.provider_id == "gemini"
    assert meta_view.model_id == "gemini-3.5-flash-lite"
    assert meta_view.request_id == "req-dp-1"
    assert meta_view.latency_ms == 142.5
    assert meta_view.model_version == "gemini-3.5-flash-lite-001"
    assert meta_view.provider_finish_reason == "STOP"
    assert meta_view.schema_version == CONTRACT_SCHEMA_VERSION

    # Blank content, raw SDK objects, and secret keys rejected
    with pytest.raises(ValidationError):
        GenerationResponse(content="   ", provider="gemini", model="gemini-3.5-flash-lite")

    with pytest.raises(ValidationError, match="non-JSON-serializable"):
        GenerationResponse(
            content="Valid text",
            provider="gemini",
            model="gemini-3.5-flash-lite",
            metadata={"raw_sdk_obj": SimpleNamespace(secret="leak")},
        )

    with pytest.raises(ValidationError, match="credential or secret"):
        GenerationResponse(
            content="Valid text",
            provider="gemini",
            model="gemini-3.5-flash-lite",
            metadata={"gemini_api_key": FAKE_KEY},
        )

    with pytest.raises(ValidationError, match="non-JSON-serializable"):
        StreamEvent(
            event_type=StreamEventType.STARTED,
            provider="gemini",
            model="gemini-3.5-flash-lite",
            metadata={"raw": SimpleNamespace()},
        )

    with pytest.raises(ValidationError, match="max_output_tokens cannot exceed"):
        ModelMetadata(
            model_id="m1",
            provider_id="p1",
            display_name="Invalid Bounds",
            context_window_tokens=1024,
            max_output_tokens=2048,
        )


def test_structured_output_schema_and_response_validation() -> None:
    # Invalid JSON Schema definitions rejected
    for invalid_schema in (
        {},
        {"type": "invalid_type"},
        {"type": ["string", "not_a_type"]},
        {"type": "object", "properties": "not_a_dict"},
        {"type": "object", "properties": {"a": "not_a_dict"}},
        {"type": "object", "required": ["dup", "dup"]},
        {"type": "object", "required": [""]},
        {"type": "array", "items": "not_a_dict"},
        {"type": "string", "enum": []},
        {"type": "object", "properties": {"sdk": {"default": SimpleNamespace()}}},
    ):
        with pytest.raises(ValidationError):
            StructuredOutputSpec(
                output_format=StructuredOutputFormat.JSON_SCHEMA,
                json_schema=invalid_schema,  # type: ignore[arg-type]
            )

    # JSON_OBJECT cannot carry json_schema
    with pytest.raises(ValidationError, match="cannot be supplied"):
        StructuredOutputSpec(
            output_format=StructuredOutputFormat.JSON_OBJECT,
            json_schema={"type": "object"},
        )

    # Invalid schema_name rejected
    with pytest.raises(ValidationError, match="schema_name"):
        StructuredOutputSpec(schema_name="123-invalid-start")

    # Malformed raw_text or mismatched parsed payload cannot masquerade as valid structured output
    with pytest.raises(ValidationError, match="valid JSON"):
        StructuredOutputResponse(
            raw_text="{malformed json",
            parsed={"ok": True},
            provider="gemini",
            model="gemini-3.5-flash-lite",
            output_format=StructuredOutputFormat.JSON_OBJECT,
        )

    with pytest.raises(ValidationError, match="does not match decoded raw_text"):
        StructuredOutputResponse(
            raw_text='{"actual": 1}',
            parsed={"fabricated": 2},
            provider="gemini",
            model="gemini-3.5-flash-lite",
            output_format=StructuredOutputFormat.JSON_OBJECT,
        )


def test_gemini_mapping_supports_extended_config_and_tool_turns() -> None:
    req = GenerationRequest(
        prompt="Continue explanation.",
        history=(
            ChatMessage(role=MessageRole.ASSISTANT, content="Calling lookup..."),
            ChatMessage(
                role=MessageRole.TOOL,
                content="O(log n)",
                tool_call_id="call_42",
                tool_name="complexity_lookup",
            ),
        ),
        config=GenerationConfig(
            temperature=0.4,
            presence_penalty=0.25,
            frequency_penalty=-0.25,
            seed=7,
            response_format=ResponseFormatType.JSON_OBJECT,
        ),
    )
    contents = build_contents(req)
    assert len(contents) == 3
    assert contents[1].parts is not None
    assert contents[1].parts[0].function_response is not None
    assert contents[1].parts[0].function_response.name == "complexity_lookup"

    cfg = build_generation_config(req, default_temperature=0.7, default_max_output_tokens=512)
    assert cfg.presence_penalty == 0.25
    assert cfg.frequency_penalty == -0.25
    assert cfg.seed == 7
    assert cfg.response_mime_type == "application/json"


@pytest.mark.asyncio
async def test_provider_interoperability_across_gemini_and_mock_via_llm_manager() -> None:
    """Verify GeminiProvider and FullFeatureMockProvider consume & return identical schemas."""

    class _FakeGeminiModels:
        async def generate_content(self, *, model: str, contents: Any, config: Any) -> Any:
            is_json = getattr(config, "response_mime_type", None) == "application/json"
            payload = (
                '{"summary": "Explain recursion", "schema": "ConceptSummary"}'
                if is_json
                else "Recursion breaks a problem into smaller self-similar subproblems."
            )
            return SimpleNamespace(
                text=payload,
                candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                usage_metadata=SimpleNamespace(
                    prompt_token_count=18,
                    candidates_token_count=12,
                    total_token_count=34,
                    cached_content_token_count=0,
                    thoughts_token_count=4,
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

    manager = LLMManager(default_provider=GEMINI_PROVIDER_ID)
    manager.register_provider(
        GeminiProvider.from_settings(gemini_settings, client=fake_gemini_client),
        default_model="gemini-3.5-flash-lite",
        allowed_models=["gemini-3.5-flash-lite"],
    )
    manager.register_provider(FullFeatureMockProvider(), default_model="mock-full-v1")
    await manager.startup()

    # Centralized policy cannot be bypassed by request.provider or request.model
    with pytest.raises(InvalidModelConfigurationError, match="not registered"):
        await manager.generate(GenerationRequest(prompt="Hi", provider="unregistered"))

    with pytest.raises(InvalidGenerationRequestError, match="not permitted"):
        await manager.generate(
            GenerationRequest(prompt="Hi", provider="gemini", model="disallowed-model")
        )

    # Identical text request processed cleanly across both providers
    shared_req = GenerationRequest(
        prompt="Explain recursion",
        system_instruction="Teach concisely.",
        request_id="req-interop-01",
        config=GenerationConfig(temperature=0.3, max_output_tokens=256),
    )

    gemini_res = await manager.generate(shared_req, provider_id="gemini")
    mock_res = await manager.generate(shared_req, provider_id="mock-full")

    for res in (gemini_res, mock_res):
        assert isinstance(res, GenerationResponse)
        assert res.request_id == "req-interop-01"
        assert res.latency_ms is not None and res.latency_ms >= 0.0
        assert res.finish_reason is FinishReason.STOP
        assert res.usage is not None and res.usage.total_tokens is not None
        decoded = json.loads(res.model_dump_json())
        assert set(decoded.keys()) == set(GenerationResponse.model_fields.keys())

    assert gemini_res.usage is not None and gemini_res.usage.reasoning_tokens == 4

    # Identical structured request processed & schema-validated across both providers
    spec = StructuredOutputSpec(
        output_format=StructuredOutputFormat.JSON_SCHEMA,
        schema_name="ConceptSummary",
        json_schema={
            "type": "object",
            "properties": {
                "summary": {"type": "string"},
                "schema": {"type": ["string", "null"]},
            },
            "required": ["summary"],
        },
    )
    shared_struct_req = GenerationRequest(
        prompt="Explain recursion",
        request_id="req-interop-struct-01",
        structured_output=spec,
    )

    gemini_struct = await manager.generate_structured(shared_struct_req, provider_id="gemini")
    mock_struct = await manager.generate_structured(shared_struct_req, provider_id="mock-full")

    for s_res in (gemini_struct, mock_struct):
        assert isinstance(s_res, StructuredOutputResponse)
        assert s_res.validation_status is StructuredValidationStatus.VALIDATED
        assert s_res.schema_name == "ConceptSummary"
        assert s_res.request_id == "req-interop-struct-01"
        assert s_res.latency_ms is not None
        assert isinstance(s_res.parsed, dict) and s_res.parsed["summary"] == "Explain recursion"
        json.loads(s_res.model_dump_json())

    # Schema violation from upstream Gemini is rejected as InvalidProviderResponseError
    strict_mismatch_spec = StructuredOutputSpec(
        output_format=StructuredOutputFormat.JSON_SCHEMA,
        schema_name="MissingRequiredField",
        json_schema={
            "type": "object",
            "properties": {"must_exist": {"type": "integer"}},
            "required": ["must_exist"],
        },
    )
    with pytest.raises(InvalidProviderResponseError, match="violated the requested JSON Schema"):
        await manager.generate_structured(
            GenerationRequest(prompt="Explain recursion"),
            strict_mismatch_spec,
            provider_id="gemini",
        )
