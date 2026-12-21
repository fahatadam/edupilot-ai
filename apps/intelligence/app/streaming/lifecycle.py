"""Streaming lifecycle state machine preventing duplicate terminal events."""

from __future__ import annotations

from enum import StrEnum
from typing import Any

from app.streaming.events import StreamingEvent, StreamingEventType
from app.streaming.exceptions import StreamingLifecycleError


class StreamState(StrEnum):
    """Explicit lifecycle states for one active streaming request."""

    INITIALIZING = "initializing"
    STREAMING = "streaming"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


_TERMINAL_STATES: frozenset[StreamState] = frozenset(
    {StreamState.COMPLETED, StreamState.FAILED, StreamState.CANCELLED}
)


class StreamLifecycleController:
    """Tracks state, monotonic sequence numbers, and terminal-event invariants per stream."""

    def __init__(
        self,
        *,
        request_id: str,
        conversation_id: str | None = None,
    ) -> None:
        self._request_id = request_id
        self._conversation_id = conversation_id
        self._state = StreamState.INITIALIZING
        self._next_sequence = 0
        self._has_emitted_content = False

    @property
    def request_id(self) -> str:
        return self._request_id

    @property
    def conversation_id(self) -> str | None:
        return self._conversation_id

    @property
    def state(self) -> StreamState:
        return self._state

    @property
    def is_terminated(self) -> bool:
        return self._state in _TERMINAL_STATES

    @property
    def has_emitted_content(self) -> bool:
        return self._has_emitted_content

    @property
    def events_emitted(self) -> int:
        return self._next_sequence

    def _allocate_sequence(self) -> int:
        seq = self._next_sequence
        self._next_sequence += 1
        return seq

    def _assert_not_terminated(self, attempted_event: StreamingEventType) -> None:
        if self.is_terminated:
            raise StreamingLifecycleError(
                f"Cannot emit '{attempted_event}' after stream entered terminal state "
                f"'{self._state}'.",
                request_id=self._request_id,
            )

    def emit_start(
        self,
        *,
        provider: str | None = None,
        model: str | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> StreamingEvent:
        """Transition from INITIALIZING to STREAMING and build the `stream_start` event."""
        if self._state is not StreamState.INITIALIZING:
            raise StreamingLifecycleError(
                f"Cannot emit stream_start from state '{self._state}'.",
                request_id=self._request_id,
            )
        self._state = StreamState.STREAMING
        data: dict[str, Any] = {}
        if provider is not None:
            data["provider"] = provider
        if model is not None:
            data["model"] = model
        return StreamingEvent(
            event=StreamingEventType.STREAM_START,
            request_id=self._request_id,
            conversation_id=self._conversation_id,
            sequence=self._allocate_sequence(),
            data=data,
            metadata=metadata or {},
        )

    def emit_delta(
        self,
        text: str,
        *,
        metadata: dict[str, Any] | None = None,
    ) -> StreamingEvent:
        """Emit an incremental `content_delta` event while in STREAMING state."""
        if self._state is not StreamState.STREAMING:
            raise StreamingLifecycleError(
                f"Cannot emit content_delta from state '{self._state}'.",
                request_id=self._request_id,
            )
        self._has_emitted_content = True
        return StreamingEvent(
            event=StreamingEventType.CONTENT_DELTA,
            request_id=self._request_id,
            conversation_id=self._conversation_id,
            sequence=self._allocate_sequence(),
            data={"text": text},
            metadata=metadata or {},
        )

    def emit_metadata(
        self,
        data: dict[str, Any],
        *,
        metadata: dict[str, Any] | None = None,
    ) -> StreamingEvent:
        """Emit a non-terminal `stream_metadata` event with usage or context telemetry."""
        self._assert_not_terminated(StreamingEventType.STREAM_METADATA)
        return StreamingEvent(
            event=StreamingEventType.STREAM_METADATA,
            request_id=self._request_id,
            conversation_id=self._conversation_id,
            sequence=self._allocate_sequence(),
            data=data,
            metadata=metadata or {},
        )

    def emit_tool_event(
        self,
        event_type: StreamingEventType,
        data: dict[str, Any],
        *,
        metadata: dict[str, Any] | None = None,
    ) -> StreamingEvent:
        """Emit a non-terminal normalized tool-call or tool-execution lifecycle event."""
        if event_type not in (
            StreamingEventType.TOOL_CALL_START,
            StreamingEventType.TOOL_CALL_DELTA,
            StreamingEventType.TOOL_CALL_READY,
            StreamingEventType.TOOL_EXECUTION_PENDING,
            StreamingEventType.TOOL_EXECUTION_COMPLETE,
            StreamingEventType.TOOL_EXECUTION_ERROR,
        ):
            raise StreamingLifecycleError(
                f"Event type '{event_type}' is not a valid tool lifecycle event.",
                request_id=self._request_id,
            )
        if self._state is not StreamState.STREAMING:
            raise StreamingLifecycleError(
                f"Cannot emit '{event_type}' from state '{self._state}'.",
                request_id=self._request_id,
            )
        return StreamingEvent(
            event=event_type,
            request_id=self._request_id,
            conversation_id=self._conversation_id,
            sequence=self._allocate_sequence(),
            data=data,
            metadata=metadata or {},
        )

    def emit_complete(
        self,
        *,
        finish_reason: str = "stop",
        provider: str | None = None,
        model: str | None = None,
        usage: dict[str, Any] | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> StreamingEvent:
        """Transition to COMPLETED and emit the single terminal `stream_complete` event."""
        self._assert_not_terminated(StreamingEventType.STREAM_COMPLETE)
        self._state = StreamState.COMPLETED
        payload: dict[str, Any] = {"finish_reason": finish_reason}
        if provider is not None:
            payload["provider"] = provider
        if model is not None:
            payload["model"] = model
        if usage is not None:
            payload["usage"] = usage
        return StreamingEvent(
            event=StreamingEventType.STREAM_COMPLETE,
            request_id=self._request_id,
            conversation_id=self._conversation_id,
            sequence=self._allocate_sequence(),
            data=payload,
            metadata=metadata or {},
        )

    def emit_error(
        self,
        *,
        code: str,
        message: str,
        retryable: bool = False,
        metadata: dict[str, Any] | None = None,
    ) -> StreamingEvent:
        """Transition to FAILED and emit the single terminal `stream_error` event."""
        self._assert_not_terminated(StreamingEventType.STREAM_ERROR)
        self._state = StreamState.FAILED
        return StreamingEvent(
            event=StreamingEventType.STREAM_ERROR,
            request_id=self._request_id,
            conversation_id=self._conversation_id,
            sequence=self._allocate_sequence(),
            data={
                "code": code,
                "message": message,
                "retryable": retryable,
                "partial": self._has_emitted_content,
            },
            metadata=metadata or {},
        )

    def emit_cancelled(
        self,
        *,
        reason: str = "client_disconnected",
        metadata: dict[str, Any] | None = None,
    ) -> StreamingEvent:
        """Transition to CANCELLED and emit the single terminal `stream_cancelled` event."""
        self._assert_not_terminated(StreamingEventType.STREAM_CANCELLED)
        self._state = StreamState.CANCELLED
        return StreamingEvent(
            event=StreamingEventType.STREAM_CANCELLED,
            request_id=self._request_id,
            conversation_id=self._conversation_id,
            sequence=self._allocate_sequence(),
            data={
                "reason": reason,
                "partial": self._has_emitted_content,
            },
            metadata=metadata or {},
        )
