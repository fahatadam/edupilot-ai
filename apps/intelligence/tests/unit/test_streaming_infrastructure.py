"""Unit tests for normalized streaming events, lifecycle guards, SSE framing, and manager."""

from __future__ import annotations

import ast
import json
from collections.abc import AsyncIterator
from contextlib import aclosing
from pathlib import Path
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.llm import (
    FinishReason,
    GenerationRequest,
    LLMManager,
    ProviderErrorCategory,
    StreamEvent,
    StreamEventType,
)
from app.streaming import (
    SseEventSerializer,
    StreamingEvent,
    StreamingEventType,
    StreamingLifecycleError,
    StreamingManager,
    StreamLifecycleController,
    StreamState,
)
from tests.fixtures.mock_providers import FullFeatureMockProvider, TextOnlyMockProvider

STREAMING_PACKAGE_ROOT = Path(__file__).resolve().parents[2] / "app" / "streaming"
_FORBIDDEN_SDK_ROOTS = {"google", "openai", "anthropic", "langchain", "langgraph"}


def test_streaming_package_has_zero_vendor_sdk_imports() -> None:
    for py_file in STREAMING_PACKAGE_ROOT.rglob("*.py"):
        tree = ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    assert alias.name.split(".")[0] not in _FORBIDDEN_SDK_ROOTS, py_file
            elif isinstance(node, ast.ImportFrom) and node.module:
                assert node.module.split(".")[0] not in _FORBIDDEN_SDK_ROOTS, py_file


def test_event_contract_validation_and_secret_rejection() -> None:
    delta = StreamingEvent(
        event=StreamingEventType.CONTENT_DELTA,
        request_id="req-100",
        conversation_id="conv-200",
        sequence=1,
        data={"text": "Newton's second law"},
    )
    assert delta.is_terminal is False
    restored = StreamingEvent.model_validate_json(delta.model_dump_json())
    assert restored.data["text"] == "Newton's second law"

    # Missing required fields per event type rejected
    with pytest.raises(ValidationError, match="data.text"):
        StreamingEvent(
            event=StreamingEventType.CONTENT_DELTA,
            request_id="req-1",
            sequence=0,
            data={},
        )
    with pytest.raises(ValidationError, match="data.code"):
        StreamingEvent(
            event=StreamingEventType.STREAM_ERROR,
            request_id="req-1",
            sequence=0,
            data={"message": "boom"},
        )
    with pytest.raises(ValidationError, match="finish_reason"):
        StreamingEvent(
            event=StreamingEventType.STREAM_COMPLETE,
            request_id="req-1",
            sequence=0,
            data={},
        )

    # Secrets and raw SDK objects forbidden in event data / metadata
    with pytest.raises(ValidationError, match="credential or secret"):
        StreamingEvent(
            event=StreamingEventType.STREAM_START,
            request_id="req-1",
            sequence=0,
            data={"api_key": "AIza-secret"},
        )
    with pytest.raises(ValidationError, match="non-JSON-serializable"):
        StreamingEvent(
            event=StreamingEventType.STREAM_METADATA,
            request_id="req-1",
            sequence=0,
            metadata={"raw_sdk": SimpleNamespace()},
        )


def test_lifecycle_state_transitions_prevent_duplicate_terminal_events() -> None:
    ctrl = StreamLifecycleController(request_id="req-life-1", conversation_id="conv-1")
    assert ctrl.state is StreamState.INITIALIZING

    # Cannot emit delta before start
    with pytest.raises(StreamingLifecycleError):
        ctrl.emit_delta("early")

    ev0 = ctrl.emit_start(provider="mock-full", model="m1")
    assert ev0.sequence == 0
    assert ctrl.state is StreamState.STREAMING

    # Cannot emit start twice
    with pytest.raises(StreamingLifecycleError):
        ctrl.emit_start()

    ev1 = ctrl.emit_delta("Hello")
    assert ev1.sequence == 1
    assert ctrl.has_emitted_content is True

    ev2 = ctrl.emit_complete(finish_reason="stop")
    assert ev2.sequence == 2
    assert ev2.is_terminal is True
    assert ctrl.state is StreamState.COMPLETED

    # Any further emission after terminal state is forbidden
    with pytest.raises(StreamingLifecycleError):
        ctrl.emit_delta("late")
    with pytest.raises(StreamingLifecycleError):
        ctrl.emit_complete(finish_reason="stop")
    with pytest.raises(StreamingLifecycleError):
        ctrl.emit_error(code="late_err", message="fail")
    with pytest.raises(StreamingLifecycleError):
        ctrl.emit_cancelled()


def test_sse_serializer_handles_multiline_unicode_and_heartbeats() -> None:
    serializer = SseEventSerializer()
    event = StreamingEvent(
        event=StreamingEventType.CONTENT_DELTA,
        request_id="req-sse-1",
        conversation_id="conv-1",
        sequence=3,
        data={"text": "Line 1\nLine 2\r\nMath: ∑ π ≈ 3.14"},
    )
    frame = serializer.serialize(event)
    assert frame.startswith("id: 3\nevent: content_delta\ndata: ")
    assert frame.endswith("\n\n")

    data_line = next(line for line in frame.splitlines() if line.startswith("data: "))
    decoded = json.loads(data_line[len("data: ") :])
    assert decoded["data"]["text"] == "Line 1\nLine 2\r\nMath: ∑ π ≈ 3.14"

    hb = serializer.serialize_heartbeat("keepalive\nignored")
    assert hb == ": keepalive ignored\n\n"


@pytest.mark.asyncio
async def test_streaming_manager_normal_empty_error_and_cancellation() -> None:
    closed_count = 0

    class _CustomStreamProvider(FullFeatureMockProvider):
        def __init__(self, mode: str) -> None:
            super().__init__()
            self._mode = mode

        @property
        def provider_id(self) -> str:
            return f"stream-{self._mode}"

        async def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
            nonlocal closed_count
            try:
                if self._mode == "empty":
                    return
                if self._mode == "fail_mid":
                    yield StreamEvent(
                        event_type=StreamEventType.STARTED,
                        provider=self.provider_id,
                        model="mock-v1",
                    )
                    yield StreamEvent(
                        event_type=StreamEventType.TEXT_DELTA,
                        provider=self.provider_id,
                        model="mock-v1",
                        delta="Partial text",
                    )
                    yield StreamEvent(
                        event_type=StreamEventType.ERROR,
                        provider=self.provider_id,
                        model="mock-v1",
                        error_category=ProviderErrorCategory.TIMEOUT,
                        error_message="Provider timed out.",
                    )
                    return
                if self._mode == "slow":
                    yield StreamEvent(
                        event_type=StreamEventType.STARTED,
                        provider=self.provider_id,
                        model="mock-v1",
                    )
                    for idx in range(5):
                        yield StreamEvent(
                            event_type=StreamEventType.TEXT_DELTA,
                            provider=self.provider_id,
                            model="mock-v1",
                            delta=f"chunk-{idx} ",
                        )
                    yield StreamEvent(
                        event_type=StreamEventType.COMPLETED,
                        provider=self.provider_id,
                        model="mock-v1",
                        finish_reason=FinishReason.STOP,
                    )
                    return
                async for item in super().stream(request):
                    yield item
            finally:
                closed_count += 1

    llm = LLMManager(default_provider="stream-normal")
    llm.register_provider(_CustomStreamProvider("normal"))
    llm.register_provider(_CustomStreamProvider("empty"))
    llm.register_provider(_CustomStreamProvider("fail_mid"))
    llm.register_provider(_CustomStreamProvider("slow"))
    llm.register_provider(TextOnlyMockProvider())
    await llm.startup()

    sm = StreamingManager()

    # 1. Normal stream emits start -> deltas -> metadata -> complete with monotonic sequences
    normal_events = [
        ev
        async for ev in sm.stream_request(
            llm,
            GenerationRequest(prompt="Explain recursion"),
            request_id="req-normal",
            conversation_id="conv-n",
        )
    ]
    assert [ev.event for ev in normal_events] == [
        StreamingEventType.STREAM_START,
        StreamingEventType.CONTENT_DELTA,
        StreamingEventType.CONTENT_DELTA,
        StreamingEventType.STREAM_METADATA,
        StreamingEventType.STREAM_COMPLETE,
    ]
    assert [ev.sequence for ev in normal_events] == [0, 1, 2, 3, 4]
    reconstructed = "".join(
        str(ev.data["text"]) for ev in normal_events if ev.event is StreamingEventType.CONTENT_DELTA
    )
    assert reconstructed == "Part 1 Part 2"
    assert normal_events[-1].data["finish_reason"] == "stop"

    # 2. Empty stream terminates cleanly without hanging
    empty_events = [
        ev
        async for ev in sm.stream_request(
            llm,
            GenerationRequest(prompt="Empty"),
            request_id="req-empty",
            provider_id="stream-empty",
        )
    ]
    assert [ev.event for ev in empty_events] == [
        StreamingEventType.STREAM_START,
        StreamingEventType.STREAM_COMPLETE,
    ]

    # 3. Mid-stream error marks partial=True and does NOT emit stream_complete
    err_events = [
        ev
        async for ev in sm.stream_request(
            llm,
            GenerationRequest(prompt="Fail"),
            request_id="req-err",
            provider_id="stream-fail_mid",
        )
    ]
    assert [ev.event for ev in err_events] == [
        StreamingEventType.STREAM_START,
        StreamingEventType.CONTENT_DELTA,
        StreamingEventType.STREAM_ERROR,
    ]
    assert err_events[-1].data["partial"] is True
    assert err_events[-1].data["code"] == "timeout"

    # 4. Unsupported streaming capability produces sanitized terminal stream_error
    unsup_events = [
        ev
        async for ev in sm.stream_request(
            llm,
            GenerationRequest(prompt="No stream"),
            request_id="req-unsup",
            provider_id="mock-text",
        )
    ]
    assert unsup_events[-1].event is StreamingEventType.STREAM_ERROR
    assert unsup_events[-1].data["code"] == "unsupported_capability"

    # 5. Disconnect checker cancels stream early and runs cleanup
    checks = 0

    async def _disconnect_after_first() -> bool:
        nonlocal checks
        checks += 1
        return checks >= 3

    cancel_events = [
        ev
        async for ev in sm.stream_request(
            llm,
            GenerationRequest(prompt="Slow"),
            request_id="req-cancel",
            provider_id="stream-slow",
            disconnect_checker=_disconnect_after_first,
        )
    ]
    assert cancel_events[-1].event is StreamingEventType.STREAM_CANCELLED
    assert cancel_events[-1].data["partial"] is True

    # 6. Early consumer close via aclosing() invokes underlying iterator cleanup
    before_close = closed_count
    async with aclosing(
        sm.stream_request(
            llm,
            GenerationRequest(prompt="Abort"),
            request_id="req-abort",
            provider_id="stream-slow",
        )
    ) as stream:
        async for ev in stream:
            if ev.event is StreamingEventType.CONTENT_DELTA:
                break
    assert closed_count == before_close + 1
