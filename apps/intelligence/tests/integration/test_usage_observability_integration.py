"""Integration tests for centralized usage, cost, and performance monitoring."""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import AsyncIterator
from contextlib import aclosing
from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from google.genai import types

import app.api.dependencies as api_dependencies
from app.core.config import Settings
from app.core.exceptions import ProviderUnavailable
from app.core.logging import JsonFormatter
from app.llm import (
    CapabilitySupport,
    FinishReason,
    GenerationRequest,
    GenerationResponse,
    InvalidProviderResponseError,
    LLMManager,
    ProviderAuthenticationError,
    ProviderCapabilities,
    ProviderCapability,
    ProviderExecutionError,
    ProviderRateLimitError,
    ProviderTimeoutError,
    StreamEvent,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputSpec,
    TokenUsage,
    ToolCallRequest,
)
from app.llm.providers.gemini import GEMINI_PROVIDER_ID, GeminiProvider
from app.main import create_app
from app.observability import (
    ObservabilityManager,
    OperationType,
    RequestOutcome,
    SafeLogger,
    StreamingStatus,
    UsageSource,
    bind_usage_context,
)
from app.schemas.agent import HistoryMessage
from app.schemas.requests import AgentRequest
from app.schemas.responses import AgentResponse
from app.services.intelligence_service import IntelligenceService
from app.streaming import StreamingEvent, StreamingEventType
from app.tools import (
    ToolAuthorizationContext,
    ToolCategory,
    ToolClassification,
    ToolDefinition,
    ToolManager,
    ToolWorkflowStatus,
)
from app.usage import (
    CostUnavailableReason,
    ModelPricing,
    ModelPricingRegistry,
)
from tests.fixtures.mock_providers import FullFeatureMockProvider

TEST_SECRET = "test-only-internal-secret-000000000000000000"
FAKE_KEY = "AIzaFakeOnlyForUnitTestingNotARealKey"
STUDENT_ID = "20000000-0000-4000-8000-000000000001"
PRIVATE_MESSAGE = "PRIVATE_STUDENT_MESSAGE_NEVER_LOG_THIS"
PRIVATE_HISTORY = "PRIVATE_CONVERSATION_HISTORY_NEVER_LOG_THIS"
REQUEST_ID_RESPOND = "11111111-1111-4111-8111-111111111111"
REQUEST_ID_STREAM = "22222222-2222-4222-8222-222222222222"

AGENT_BODY: dict[str, Any] = {
    "studentId": STUDENT_ID,
    "agent": "edututor",
    "message": PRIVATE_MESSAGE,
    "history": [{"role": "user", "content": PRIVATE_HISTORY}],
    "context": {"studyLevel": 100, "careerGoal": "Mechanical engineering"},
}
STREAM_BODY: dict[str, Any] = {
    **AGENT_BODY,
    "conversationId": "30000000-0000-4000-8000-000000000009",
}


class _ListHandler(logging.Handler):
    def __init__(self, records: list[logging.LogRecord]) -> None:
        super().__init__()
        self.records = records

    def emit(self, record: logging.LogRecord) -> None:
        self.records.append(record)


def _capturing_logger(name: str) -> tuple[logging.Logger, list[logging.LogRecord]]:
    logger = logging.getLogger(name)
    logger.handlers.clear()
    logger.setLevel(logging.DEBUG)
    logger.propagate = False
    records: list[logging.LogRecord] = []
    logger.addHandler(_ListHandler(records))
    return logger, records


def _pricing(
    provider: str = "mock-full",
    model: str = "mock-full-v1",
    **overrides: Any,
) -> ModelPricing:
    values: dict[str, Any] = {
        "provider": provider,
        "model": model,
        "currency": "USD",
        "input_price": Decimal("2.00"),
        "output_price": Decimal("4.00"),
        "effective_date": date(2020, 1, 1),
        "version": "test-v1",
    }
    values.update(overrides)
    return ModelPricing(**values)


def _observability(
    *definitions: ModelPricing,
    logger_name: str,
) -> tuple[ObservabilityManager, list[logging.LogRecord]]:
    logger, records = _capturing_logger(logger_name)
    registry = ModelPricingRegistry(definitions)
    return (
        ObservabilityManager(
            pricing_registry=registry,
            logger=SafeLogger(logger),
            environment="test",
        ),
        records,
    )


def _render_logs(records: list[logging.LogRecord]) -> str:
    return "\n".join(JsonFormatter().format(record) for record in records)


def _parse_sse_events(raw_body: str) -> list[StreamingEvent]:
    events: list[StreamingEvent] = []
    for block in raw_body.split("\n\n"):
        if not block.strip():
            continue
        data_lines = [line[6:] for line in block.splitlines() if line.startswith("data: ")]
        if data_lines:
            events.append(StreamingEvent.model_validate(json.loads("\n".join(data_lines))))
    return events


class _FailingProvider(FullFeatureMockProvider):
    def __init__(self, provider_id: str, error: Exception) -> None:
        super().__init__(default_model="failing-model")
        self._provider_id = provider_id
        self._error = error

    @property
    def provider_id(self) -> str:
        return self._provider_id

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        del request
        raise self._error


class _BlockingProvider(FullFeatureMockProvider):
    def __init__(self) -> None:
        super().__init__(default_model="blocking-model")
        self.started_event = asyncio.Event()

    @property
    def provider_id(self) -> str:
        return "blocking-provider"

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        self.started_event.set()
        await asyncio.Event().wait()
        return await super().generate(request)


class _StreamingProvider(FullFeatureMockProvider):
    def __init__(self) -> None:
        super().__init__(default_model="stream-model")

    @property
    def provider_id(self) -> str:
        return "stream-provider"

    async def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
        model = request.model or "stream-model"
        provider = self.provider_id
        yield StreamEvent(
            event_type=StreamEventType.STARTED,
            provider=provider,
            model=model,
        )
        if request.prompt == "interrupt":
            yield StreamEvent(
                event_type=StreamEventType.TEXT_DELTA,
                provider=provider,
                model=model,
                delta="partial",
            )
            error = ProviderExecutionError(
                "Stream interrupted after partial output.",
                provider_id=provider,
            )
            error.usage = TokenUsage(prompt_tokens=8, completion_tokens=2, total_tokens=10)
            raise error
        if request.prompt == "cancel":
            yield StreamEvent(
                event_type=StreamEventType.TEXT_DELTA,
                provider=provider,
                model=model,
                delta="first",
            )
            yield StreamEvent(
                event_type=StreamEventType.TEXT_DELTA,
                provider=provider,
                model=model,
                delta="second",
            )
            yield StreamEvent(
                event_type=StreamEventType.COMPLETED,
                provider=provider,
                model=model,
                finish_reason=FinishReason.STOP,
            )
            return

        yield StreamEvent(
            event_type=StreamEventType.TEXT_DELTA,
            provider=provider,
            model=model,
            delta="Hello ",
            usage=TokenUsage(prompt_tokens=10, completion_tokens=1, total_tokens=11),
        )
        yield StreamEvent(
            event_type=StreamEventType.TEXT_DELTA,
            provider=provider,
            model=model,
            delta="world",
            usage=TokenUsage(completion_tokens=3, total_tokens=13),
        )
        yield StreamEvent(
            event_type=StreamEventType.TOOL_CALL,
            provider=provider,
            model=model,
            tool_calls=(
                ToolCallRequest(
                    tool_call_id="stream_call_1",
                    tool_name="get_learning_progress",
                    arguments={"course_code": "CS201"},
                ),
                ToolCallRequest(
                    tool_call_id="stream_call_2",
                    tool_name="get_learning_progress",
                    arguments={"course_code": "MATH101"},
                ),
            ),
        )
        yield StreamEvent(
            event_type=StreamEventType.COMPLETED,
            provider=provider,
            model=model,
            finish_reason=FinishReason.STOP,
            usage=TokenUsage(completion_tokens=4, total_tokens=14),
        )


class _ToolWorkflowProvider(FullFeatureMockProvider):
    def __init__(self) -> None:
        super().__init__(default_model="tool-model")
        self._capabilities = ProviderCapabilities(
            features={
                ProviderCapability.TEXT_GENERATION: CapabilitySupport.SUPPORTED,
                ProviderCapability.TOOL_CALLING: CapabilitySupport.SUPPORTED,
                ProviderCapability.USAGE_METADATA: CapabilitySupport.SUPPORTED,
            }
        )
        self.calls = 0

    @property
    def provider_id(self) -> str:
        return "tool-provider"

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        self.calls += 1
        model = request.model or "tool-model"
        if self.calls == 1:
            return GenerationResponse(
                content="",
                provider=self.provider_id,
                model=model,
                finish_reason=FinishReason.TOOL_CALL,
                tool_calls=(
                    ToolCallRequest(
                        tool_call_id="tool_call_1",
                        tool_name="get_learning_progress",
                        arguments={"course_code": "CS201"},
                    ),
                ),
                usage=TokenUsage(prompt_tokens=20, completion_tokens=4, total_tokens=24),
            )
        return GenerationResponse(
            content="You have completed 85% of CS201.",
            provider=self.provider_id,
            model=model,
            finish_reason=FinishReason.STOP,
            usage=TokenUsage(prompt_tokens=30, completion_tokens=6, total_tokens=36),
        )


class _LegacyUsageProvider:
    provider_id = "legacy"
    model = "legacy-v1"

    async def generate_with_usage(
        self,
        *,
        instructions: str,
        message: str,
        history: list[HistoryMessage],
    ) -> tuple[AgentResponse, TokenUsage | None]:
        assert instructions
        assert message
        del history
        return (
            AgentResponse(
                content="Legacy fixture answer",
                provider=self.provider_id,
                model=self.model,
            ),
            TokenUsage(prompt_tokens=30, completion_tokens=10, total_tokens=40),
        )

    async def generate(
        self,
        *,
        instructions: str,
        message: str,
        history: list[HistoryMessage],
    ) -> AgentResponse:
        response, _ = await self.generate_with_usage(
            instructions=instructions,
            message=message,
            history=history,
        )
        return response


class _FailingLegacyProvider:
    provider_id = "legacy"
    model = "legacy-v1"

    async def generate_with_usage(
        self,
        *,
        instructions: str,
        message: str,
        history: list[HistoryMessage],
    ) -> tuple[AgentResponse, TokenUsage | None]:
        del instructions, message, history
        raise ProviderUnavailable("Legacy provider failed safely.")


@pytest.mark.asyncio
async def test_llm_manager_generate_and_structured_record_usage_cost_and_latency() -> None:
    obs, logs = _observability(_pricing(), logger_name="test.obs.generate")
    manager = LLMManager(default_provider="mock-full", observability=obs)
    manager.register_provider(FullFeatureMockProvider())
    await manager.startup()

    with bind_usage_context(
        request_id="req_generate_1",
        feature="edututor",
        module="intelligence",
    ):
        response = await manager.generate(
            GenerationRequest(
                prompt=PRIVATE_MESSAGE,
                metadata={
                    "prompt_id": "edututor.concept_explanation",
                    "prompt_version": "1.0.0",
                    "request_type": "concept_explanation",
                    "message": PRIVATE_MESSAGE,
                    "student_id": STUDENT_ID,
                    "prompt_category": "x" * 200,
                },
            )
        )

    assert response.content.endswith(PRIVATE_MESSAGE)
    assert response.provider == "mock-full"
    assert response.model == "mock-full-v1"
    record = obs.list_records(request_id="req_generate_1")[0]
    assert record.provider == "mock-full"
    assert record.model == "mock-full-v1"
    assert record.operation is OperationType.GENERATE
    assert record.outcome is RequestOutcome.SUCCESS
    assert record.feature == "edututor"
    assert record.module == "intelligence"
    assert record.usage == TokenUsage(prompt_tokens=10, completion_tokens=5, total_tokens=15)
    assert record.usage_source is UsageSource.PROVIDER_REPORTED
    assert record.latency_ms >= 0
    assert record.provider_latency_ms is not None and record.provider_latency_ms >= 0
    assert record.cost.available is True
    assert record.cost.complete is True
    assert record.cost.input_cost == Decimal("0.00002")
    assert record.cost.output_cost == Decimal("0.00002")
    assert record.cost.total_cost == Decimal("0.00004")
    assert record.cost.pricing_version == "test-v1"
    assert record.cost.is_estimate is True
    assert record.metadata == {
        "prompt_id": "edututor.concept_explanation",
        "prompt_version": "1.0.0",
        "request_type": "concept_explanation",
    }

    with bind_usage_context(
        request_id="req_structured_1",
        feature="assessment",
        module="intelligence",
    ):
        structured = await manager.generate_structured(
            GenerationRequest(
                prompt="Summarize the lesson.",
                metadata={"structured_output_format": "json_object"},
            ),
            StructuredOutputSpec(
                output_format=StructuredOutputFormat.JSON_OBJECT,
                schema_name="summary",
            ),
        )

    assert structured.parsed["schema"] == "summary"
    structured_record = obs.list_records(request_id="req_structured_1")[0]
    assert structured_record.operation is OperationType.GENERATE_STRUCTURED
    assert structured_record.feature == "assessment"
    assert structured_record.usage == TokenUsage(
        prompt_tokens=12,
        completion_tokens=8,
        total_tokens=20,
    )
    assert structured_record.cost.total_cost == Decimal("0.000056")
    assert structured_record.metadata == {"structured_output_format": "json_object"}

    snapshot = obs.metrics_snapshot()
    assert snapshot.overall.request_count == 2
    assert snapshot.overall.total_tokens == 35
    assert snapshot.by_provider["mock-full"].request_count == 2
    assert snapshot.by_feature["edututor"].request_count == 1
    assert snapshot.by_feature["assessment"].request_count == 1

    serialized = "\n".join(item.model_dump_json() for item in obs.list_records())
    rendered = _render_logs(logs)
    for private_value in (PRIVATE_MESSAGE, STUDENT_ID):
        assert private_value not in serialized
        assert private_value not in rendered


@pytest.mark.asyncio
async def test_llm_manager_maps_provider_failures_and_captures_failed_attempt_usage() -> None:
    obs, _ = _observability(
        _pricing("failing-timeout", "failing-model"),
        _pricing("failing-rate", "failing-model"),
        _pricing("failing-auth", "failing-model"),
        _pricing("failing-invalid", "failing-model"),
        _pricing("failing-exec", "failing-model"),
        logger_name="test.obs.failures",
    )
    timeout_error = ProviderTimeoutError("Timed out", provider_id="failing-timeout")
    timeout_error.usage = TokenUsage(prompt_tokens=40, completion_tokens=0, total_tokens=40)
    cases: list[tuple[str, Exception, RequestOutcome, str]] = [
        ("failing-timeout", timeout_error, RequestOutcome.TIMEOUT, "timeout"),
        (
            "failing-rate",
            ProviderRateLimitError("Rate limited", provider_id="failing-rate"),
            RequestOutcome.RATE_LIMITED,
            "rate_limited",
        ),
        (
            "failing-auth",
            ProviderAuthenticationError("Authentication failed", provider_id="failing-auth"),
            RequestOutcome.PROVIDER_UNAVAILABLE,
            "authentication_failed",
        ),
        (
            "failing-invalid",
            InvalidProviderResponseError("Invalid response", provider_id="failing-invalid"),
            RequestOutcome.FAILED,
            "invalid_response",
        ),
        (
            "failing-exec",
            ProviderExecutionError("Provider failure", provider_id="failing-exec"),
            RequestOutcome.PROVIDER_UNAVAILABLE,
            "provider_failure",
        ),
    ]

    for index, (provider_id, error, expected_outcome, expected_category) in enumerate(cases):
        manager = LLMManager(default_provider=provider_id, observability=obs)
        manager.register_provider(_FailingProvider(provider_id, error))
        await manager.startup()
        request_id = f"req_failure_{index}"
        with (
            bind_usage_context(
                request_id=request_id,
                feature="edututor",
                module="intelligence",
            ),
            pytest.raises(type(error)),
        ):
            await manager.generate(GenerationRequest(prompt="Trigger failure."))

        record = obs.list_records(request_id=request_id)[0]
        assert record.provider == provider_id
        assert record.model == "failing-model"
        assert record.outcome is expected_outcome
        assert record.error_category == expected_category
        if provider_id == "failing-timeout":
            assert record.usage == TokenUsage(
                prompt_tokens=40,
                completion_tokens=0,
                total_tokens=40,
            )
            assert record.usage_source is UsageSource.PROVIDER_REPORTED
            assert record.cost.available is True
            assert record.cost.total_cost == Decimal("0.00008")
        else:
            assert record.usage is None
            assert record.usage_source is UsageSource.UNAVAILABLE
            assert record.cost.available is False
            assert record.cost.reason is CostUnavailableReason.MISSING_TOKEN_USAGE

    snapshot = obs.metrics_snapshot()
    assert snapshot.overall.request_count == 5
    assert snapshot.overall.failure_count == 5
    assert snapshot.overall.timeout_count == 1
    assert snapshot.overall.rate_limited_count == 1
    assert snapshot.overall.provider_unavailable_count == 2


@pytest.mark.asyncio
async def test_llm_manager_cancellation_records_cancelled_outcome() -> None:
    obs, logs = _observability(
        _pricing("blocking-provider", "blocking-model"),
        logger_name="test.obs.cancel",
    )
    provider = _BlockingProvider()
    manager = LLMManager(default_provider=provider.provider_id, observability=obs)
    manager.register_provider(provider)
    await manager.startup()

    with bind_usage_context(
        request_id="req_cancel_1",
        feature="edututor",
        module="intelligence",
    ):
        task = asyncio.create_task(manager.generate(GenerationRequest(prompt="Wait forever.")))
        await provider.started_event.wait()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    record = obs.list_records(request_id="req_cancel_1")[0]
    assert record.outcome is RequestOutcome.CANCELLED
    assert record.error_category is None
    assert record.usage is None
    assert record.cost.available is False
    assert record.latency_ms >= 0
    assert logs[-1].levelno == logging.INFO


@pytest.mark.asyncio
async def test_streaming_accumulates_cumulative_usage_measures_ttft_and_counts_tools() -> None:
    obs, _ = _observability(
        _pricing("stream-provider", "stream-model"),
        logger_name="test.obs.stream",
    )
    provider = _StreamingProvider()
    manager = LLMManager(default_provider=provider.provider_id, observability=obs)
    manager.register_provider(provider)
    await manager.startup()

    with bind_usage_context(
        request_id="req_stream_1",
        feature="edututor",
        module="intelligence",
    ):
        events = [event async for event in manager.stream(GenerationRequest(prompt="complete"))]

    assert [event.event_type for event in events] == [
        StreamEventType.STARTED,
        StreamEventType.TEXT_DELTA,
        StreamEventType.TEXT_DELTA,
        StreamEventType.TOOL_CALL,
        StreamEventType.COMPLETED,
    ]
    assert "".join(event.delta or "" for event in events) == "Hello world"
    record = obs.list_records(request_id="req_stream_1")[0]
    assert record.operation is OperationType.STREAM
    assert record.outcome is RequestOutcome.SUCCESS
    assert record.streaming_status is StreamingStatus.COMPLETED
    assert record.usage == TokenUsage(prompt_tokens=10, completion_tokens=4, total_tokens=14)
    assert record.usage_source is UsageSource.PROVIDER_REPORTED
    assert record.tool_call_count == 2
    assert record.first_token_at is not None
    assert record.time_to_first_token_ms is not None
    assert record.provider_latency_ms is not None
    assert record.provider_latency_ms >= 0
    assert record.cost.total_cost == Decimal("0.000036")


@pytest.mark.asyncio
async def test_streaming_interruption_and_early_close_have_accurate_outcomes() -> None:
    obs, _ = _observability(
        _pricing("stream-provider", "stream-model"),
        logger_name="test.obs.stream.failures",
    )
    provider = _StreamingProvider()
    manager = LLMManager(default_provider=provider.provider_id, observability=obs)
    manager.register_provider(provider)
    await manager.startup()

    with (
        bind_usage_context(
            request_id="req_stream_interrupt",
            feature="edututor",
            module="intelligence",
        ),
        pytest.raises(ProviderExecutionError),
    ):
        async for _ in manager.stream(GenerationRequest(prompt="interrupt")):
            pass

    interrupted = obs.list_records(request_id="req_stream_interrupt")[0]
    assert interrupted.outcome is RequestOutcome.PARTIAL_SUCCESS
    assert interrupted.streaming_status is StreamingStatus.INTERRUPTED
    assert interrupted.error_category == "provider_failure"
    assert interrupted.usage == TokenUsage(
        prompt_tokens=8,
        completion_tokens=2,
        total_tokens=10,
    )
    assert interrupted.time_to_first_token_ms is not None

    with bind_usage_context(
        request_id="req_stream_cancel",
        feature="edututor",
        module="intelligence",
    ):
        async with aclosing(manager.stream(GenerationRequest(prompt="cancel"))) as events:
            first = await anext(events)
            second = await anext(events)
            assert first.event_type is StreamEventType.STARTED
            assert second.event_type is StreamEventType.TEXT_DELTA
            assert second.delta == "first"

    cancelled = obs.list_records(request_id="req_stream_cancel")[0]
    assert cancelled.outcome is RequestOutcome.CANCELLED
    assert cancelled.streaming_status is StreamingStatus.CANCELLED
    assert cancelled.usage is None


@pytest.mark.asyncio
async def test_retry_context_and_duplicate_recording_prevention() -> None:
    obs, logs = _observability(_pricing(), logger_name="test.obs.retries")
    manager = LLMManager(default_provider="mock-full", observability=obs)
    manager.register_provider(FullFeatureMockProvider())
    await manager.startup()

    with bind_usage_context(
        request_id="req_retry_1",
        feature="edututor",
        module="intelligence",
        retry_count=0,
    ):
        await manager.generate(GenerationRequest(prompt="first attempt", request_id="req_retry_1"))
        with bind_usage_context(retry_count=1):
            await manager.generate(
                GenerationRequest(prompt="retry attempt", request_id="req_retry_1")
            )
            await manager.generate(
                GenerationRequest(prompt="duplicate event", request_id="req_retry_1")
            )

    records = obs.list_records(request_id="req_retry_1")
    assert len(records) == 2
    assert [record.retry_count for record in records] == [0, 1]
    assert [record.attempt for record in records] == [1, 2]
    assert obs.repository.count() == 2
    assert len(logs) == 2
    snapshot = obs.metrics_snapshot()
    assert snapshot.overall.request_count == 2
    assert snapshot.overall.retry_total == 1
    assert snapshot.overall.total_tokens == 30


@pytest.mark.asyncio
async def test_tool_workflow_records_each_model_cycle_with_shared_workflow_id() -> None:
    obs, _ = _observability(
        _pricing("tool-provider", "tool-model"),
        logger_name="test.obs.tools",
    )
    provider = _ToolWorkflowProvider()
    manager = LLMManager(default_provider=provider.provider_id, observability=obs)
    manager.register_provider(provider)
    await manager.startup()

    executed: list[dict[str, Any]] = []

    def handler(arguments: dict[str, Any], context: ToolAuthorizationContext) -> dict[str, Any]:
        del context
        executed.append(arguments)
        return {"course_code": arguments["course_code"], "completion_pct": 85}

    tool_manager = ToolManager()
    tool_manager.register_tool(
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
            allowed_features=frozenset({"edututor"}),
        ),
        handler=handler,
    )

    with bind_usage_context(
        request_id="req_tool_workflow",
        feature="edututor",
        module="intelligence",
    ):
        result = await tool_manager.run_workflow(
            manager,
            GenerationRequest(prompt="How am I doing?", request_id="req_tool_workflow"),
            context=ToolAuthorizationContext(
                authenticated_student_id=UUID(STUDENT_ID),
                feature="edututor",
                request_id="req_tool_workflow",
            ),
        )

    assert result.status is ToolWorkflowStatus.COMPLETED
    assert result.cycles_used == 2
    assert executed == [{"course_code": "CS201"}]
    records = obs.list_records(request_id="req_tool_workflow")
    assert len(records) == 2
    assert [record.tool_call_cycle for record in records] == [1, 2]
    assert all(record.workflow_id == "req_tool_workflow" for record in records)
    assert all(record.feature == "edututor" for record in records)
    assert [record.tool_call_count for record in records] == [1, 0]
    assert [record.usage.total_tokens for record in records if record.usage is not None] == [
        24,
        36,
    ]
    assert sum(
        (record.cost.total_cost or Decimal(0)) for record in records if record.cost.available
    ) == Decimal("0.00014")


@pytest.mark.asyncio
async def test_gemini_generate_usage_is_normalized_and_costed_through_manager() -> None:
    class _FakeGeminiModels:
        async def generate_content(self, *, model: str, contents: Any, config: Any) -> Any:
            del contents, config
            return SimpleNamespace(
                text="Gemini answer",
                function_calls=[],
                candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                usage_metadata=types.GenerateContentResponseUsageMetadata(
                    prompt_token_count=120,
                    candidates_token_count=40,
                    total_token_count=165,
                    cached_content_token_count=20,
                    thoughts_token_count=5,
                    tool_use_prompt_token_count=0,
                ),
                model_version=f"{model}-001",
                prompt_feedback=None,
            )

    pricing = _pricing(
        "gemini",
        "gemini-test-model",
        input_price=Decimal("1.00"),
        output_price=Decimal("2.00"),
        cached_input_price=Decimal("0.25"),
        reasoning_price=Decimal("2.00"),
        tool_use_prompt_price=Decimal("1.00"),
        version="gemini-test-v1",
    )
    obs, _ = _observability(pricing, logger_name="test.obs.gemini.generate")
    settings = Settings(
        _env_file=None,
        app_env="test",
        gemini_api_key=FAKE_KEY,
        gemini_model="gemini-test-model",
    )
    provider = GeminiProvider.from_settings(
        settings,
        client=SimpleNamespace(aio=SimpleNamespace(models=_FakeGeminiModels())),
    )
    manager = LLMManager(
        default_provider=GEMINI_PROVIDER_ID,
        default_model="gemini-test-model",
        observability=obs,
    )
    manager.register_provider(provider, default_model="gemini-test-model")
    await manager.startup()

    with bind_usage_context(
        request_id="req_gemini_generate",
        feature="edututor",
        module="intelligence",
    ):
        response = await manager.generate(GenerationRequest(prompt="Explain gravity."))

    assert response.content == "Gemini answer"
    record = obs.list_records(request_id="req_gemini_generate")[0]
    assert record.provider == GEMINI_PROVIDER_ID
    assert record.model == "gemini-test-model"
    assert record.usage == TokenUsage(
        prompt_tokens=120,
        completion_tokens=40,
        total_tokens=165,
        cached_tokens=20,
        reasoning_tokens=5,
        tool_use_prompt_tokens=0,
    )
    assert record.cost.available is True
    assert record.cost.complete is True
    assert record.cost.input_cost == Decimal("0.000105")
    assert record.cost.output_cost == Decimal("0.00008")
    assert record.cost.cached_input_cost == Decimal("0.000005")
    assert record.cost.reasoning_cost == Decimal("0.00001")
    assert record.cost.total_cost == Decimal("0.000195")
    assert record.cost.pricing_version == "gemini-test-v1"


@pytest.mark.asyncio
async def test_gemini_streaming_usage_and_ttft_flow_through_manager() -> None:
    class _FakeGeminiStreamModels:
        async def generate_content_stream(
            self,
            *,
            model: str,
            contents: Any,
            config: Any,
        ) -> AsyncIterator[Any]:
            del model, contents, config

            async def _gen() -> AsyncIterator[Any]:
                yield SimpleNamespace(
                    text="Part A ",
                    function_calls=[],
                    candidates=[SimpleNamespace(finish_reason=None)],
                    usage_metadata=SimpleNamespace(
                        prompt_token_count=10,
                        candidates_token_count=1,
                        total_token_count=11,
                        cached_content_token_count=4,
                        thoughts_token_count=0,
                        tool_use_prompt_token_count=0,
                    ),
                    model_version=None,
                    prompt_feedback=None,
                )
                yield SimpleNamespace(
                    text="Part B",
                    function_calls=[],
                    candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
                    usage_metadata=SimpleNamespace(
                        prompt_token_count=None,
                        candidates_token_count=6,
                        total_token_count=16,
                        cached_content_token_count=None,
                        thoughts_token_count=2,
                        tool_use_prompt_token_count=None,
                    ),
                    model_version=None,
                    prompt_feedback=None,
                )

            return _gen()

    pricing = _pricing(
        "gemini",
        "gemini-test-model",
        input_price=Decimal("1.00"),
        output_price=Decimal("2.00"),
        cached_input_price=Decimal("0.25"),
        reasoning_price=Decimal("2.00"),
        tool_use_prompt_price=Decimal("1.00"),
        version="gemini-test-v1",
    )
    obs, _ = _observability(pricing, logger_name="test.obs.gemini.stream")
    settings = Settings(
        _env_file=None,
        app_env="test",
        gemini_api_key=FAKE_KEY,
        gemini_model="gemini-test-model",
    )
    provider = GeminiProvider.from_settings(
        settings,
        client=SimpleNamespace(aio=SimpleNamespace(models=_FakeGeminiStreamModels())),
    )
    manager = LLMManager(
        default_provider=GEMINI_PROVIDER_ID,
        default_model="gemini-test-model",
        observability=obs,
    )
    manager.register_provider(provider, default_model="gemini-test-model")
    await manager.startup()

    with bind_usage_context(
        request_id="req_gemini_stream",
        feature="edututor",
        module="intelligence",
    ):
        events = [event async for event in manager.stream(GenerationRequest(prompt="Greet."))]

    assert "".join(event.delta or "" for event in events) == "Part A Part B"
    record = obs.list_records(request_id="req_gemini_stream")[0]
    assert record.operation is OperationType.STREAM
    assert record.outcome is RequestOutcome.SUCCESS
    assert record.streaming_status is StreamingStatus.COMPLETED
    assert record.usage == TokenUsage(
        prompt_tokens=10,
        completion_tokens=6,
        total_tokens=16,
        cached_tokens=4,
        reasoning_tokens=2,
        tool_use_prompt_tokens=0,
    )
    assert record.time_to_first_token_ms is not None
    assert record.cost.total_cost == Decimal("0.000023")


@pytest.mark.asyncio
async def test_intelligence_service_records_legacy_success_and_provider_unavailable() -> None:
    obs, logs = _observability(
        _pricing("legacy", "legacy-v1"),
        logger_name="test.obs.legacy.service",
    )
    service = IntelligenceService(_LegacyUsageProvider(), observability=obs)
    request = AgentRequest(
        studentId=UUID(STUDENT_ID),
        agent="edututor",
        message=PRIVATE_MESSAGE,
        history=[],
    )

    with bind_usage_context(
        request_id="req_legacy_success",
        feature="edututor",
        module="intelligence",
    ):
        response = await service.respond(request)

    assert response.content == "Legacy fixture answer"
    record = obs.list_records(request_id="req_legacy_success")[0]
    assert record.operation is OperationType.LEGACY_GENERATE
    assert record.outcome is RequestOutcome.SUCCESS
    assert record.provider == "legacy"
    assert record.model == "legacy-v1"
    assert record.feature == "edututor"
    assert record.usage == TokenUsage(prompt_tokens=30, completion_tokens=10, total_tokens=40)
    assert record.cost.total_cost == Decimal("0.0001")
    assert record.metadata == {"request_type": "legacy_agents_respond"}

    failing_service = IntelligenceService(_FailingLegacyProvider(), observability=obs)
    with (
        bind_usage_context(
            request_id="req_legacy_failure",
            feature="edututor",
            module="intelligence",
        ),
        pytest.raises(ProviderUnavailable),
    ):
        await failing_service.respond(request)

    failed = obs.list_records(request_id="req_legacy_failure")[0]
    assert failed.outcome is RequestOutcome.PROVIDER_UNAVAILABLE
    assert failed.error_category == "provider_unavailable"
    assert failed.usage is None
    assert failed.usage_source is UsageSource.UNAVAILABLE
    assert failed.cost.available is False
    assert failed.cost.reason is CostUnavailableReason.MISSING_TOKEN_USAGE

    serialized = "\n".join(item.model_dump_json() for item in obs.list_records())
    rendered = _render_logs(logs)
    for private_value in (PRIVATE_MESSAGE, STUDENT_ID):
        assert private_value not in serialized
        assert private_value not in rendered


def test_agents_respond_route_records_legacy_usage_without_private_content(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    obs, logs = _observability(
        _pricing("legacy", "legacy-v1"),
        logger_name="test.obs.legacy.route",
    )
    legacy_provider = _LegacyUsageProvider()
    monkeypatch.setattr(api_dependencies, "build_provider", lambda _settings: legacy_provider)
    llm = LLMManager(default_provider="mock-full", observability=obs)
    llm.register_provider(FullFeatureMockProvider())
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
            "/v1/agents/respond",
            headers={
                "Authorization": f"Bearer {TEST_SECRET}",
                "X-Request-Id": REQUEST_ID_RESPOND,
            },
            json=AGENT_BODY,
        )
        assert response.status_code == 200
        assert response.json()["content"] == "Legacy fixture answer"
        records = obs.list_records(request_id=REQUEST_ID_RESPOND)
        assert len(records) == 1
        record = records[0]

    assert record.operation is OperationType.LEGACY_GENERATE
    assert record.feature == "edututor"
    assert record.module == "intelligence"
    assert record.metadata == {"request_type": "legacy_agents_respond"}
    assert record.usage == TokenUsage(prompt_tokens=30, completion_tokens=10, total_tokens=40)
    assert record.cost.total_cost == Decimal("0.0001")
    serialized = record.model_dump_json()
    rendered = _render_logs(logs)
    for private_value in (PRIVATE_MESSAGE, PRIVATE_HISTORY, STUDENT_ID, TEST_SECRET):
        assert private_value not in serialized
        assert private_value not in rendered
        assert private_value not in response.text


def test_agents_stream_route_records_usage_ttft_and_safe_attribution() -> None:
    obs, logs = _observability(_pricing(), logger_name="test.obs.stream.route")
    llm = LLMManager(default_provider="mock-full", observability=obs)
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
                "X-Request-Id": REQUEST_ID_STREAM,
            },
            json=STREAM_BODY,
        )
        assert response.status_code == 200
        events = _parse_sse_events(response.text)
        assert [event.event for event in events] == [
            StreamingEventType.STREAM_START,
            StreamingEventType.STREAM_METADATA,
            StreamingEventType.CONTENT_DELTA,
            StreamingEventType.CONTENT_DELTA,
            StreamingEventType.STREAM_METADATA,
            StreamingEventType.STREAM_COMPLETE,
        ]
        records = obs.list_records(request_id=REQUEST_ID_STREAM)
        assert len(records) == 1
        record = records[0]

    assert record.operation is OperationType.STREAM
    assert record.outcome is RequestOutcome.SUCCESS
    assert record.streaming_status is StreamingStatus.COMPLETED
    assert record.provider == "mock-full"
    assert record.model == "mock-full-v1"
    assert record.feature == "edututor"
    assert record.module == "intelligence"
    assert record.usage == TokenUsage(prompt_tokens=10, completion_tokens=4, total_tokens=14)
    assert record.time_to_first_token_ms is not None
    assert record.provider_latency_ms is not None
    assert record.cost.total_cost == Decimal("0.000036")
    assert record.metadata["prompt_id"] == "edututor.concept_explanation"
    assert record.metadata["prompt_version"]
    assert record.metadata["prompt_category"] == "tutoring"
    serialized = record.model_dump_json()
    rendered = _render_logs(logs)
    for private_value in (PRIVATE_MESSAGE, PRIVATE_HISTORY, STUDENT_ID, TEST_SECRET):
        assert private_value not in serialized
        assert private_value not in rendered
        assert private_value not in response.text
