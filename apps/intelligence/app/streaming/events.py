"""Normalized, provider-independent application-level streaming event contracts.

Translates internal LLM adapter `StreamEvent` objects (Task 05) into the stable
external event contract consumed by FastAPI SSE responses, NestJS, and Next.js.
Contains zero vendor SDK imports.
"""

from __future__ import annotations

from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

from app.llm.contracts import validate_request_identifier, validate_safe_metadata_dict


class StreamingEventType(StrEnum):
    """Canonical event types emitted across FastAPI -> NestJS -> Next.js streams."""

    STREAM_START = "stream_start"
    CONTENT_DELTA = "content_delta"
    TOOL_CALL_START = "tool_call_start"
    TOOL_CALL_DELTA = "tool_call_delta"
    TOOL_CALL_READY = "tool_call_ready"
    TOOL_EXECUTION_PENDING = "tool_execution_pending"
    TOOL_EXECUTION_COMPLETE = "tool_execution_complete"
    TOOL_EXECUTION_ERROR = "tool_execution_error"
    STREAM_METADATA = "stream_metadata"
    STREAM_ERROR = "stream_error"
    STREAM_COMPLETE = "stream_complete"
    STREAM_CANCELLED = "stream_cancelled"


TERMINAL_STREAM_EVENTS: frozenset[StreamingEventType] = frozenset(
    {
        StreamingEventType.STREAM_COMPLETE,
        StreamingEventType.STREAM_ERROR,
        StreamingEventType.STREAM_CANCELLED,
    }
)


class StreamingEvent(BaseModel):
    """Validated, ordered streaming event decoupled from any specific LLM vendor."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    event: StreamingEventType
    request_id: str = Field(min_length=1, max_length=128)
    conversation_id: str | None = Field(default=None, min_length=1, max_length=128)
    sequence: StrictInt = Field(ge=0)
    data: dict[str, Any] = Field(default_factory=dict)
    timestamp: datetime = Field(default_factory=lambda: datetime.now(UTC))
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("request_id")
    @classmethod
    def _check_request_id(cls, value: str) -> str:
        return validate_request_identifier(value)

    @field_validator("data")
    @classmethod
    def _check_data(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="streaming_event.data")

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="streaming_event.metadata")

    @model_validator(mode="after")
    def _validate_event_payload(self) -> StreamingEvent:
        if self.event is StreamingEventType.CONTENT_DELTA:
            text = self.data.get("text")
            if not isinstance(text, str):
                raise ValueError("content_delta events must include string field data.text.")
        elif self.event is StreamingEventType.STREAM_ERROR:
            code = self.data.get("code")
            message = self.data.get("message")
            if not isinstance(code, str) or not code.strip():
                raise ValueError("stream_error events must include non-empty string data.code.")
            if not isinstance(message, str) or not message.strip():
                raise ValueError("stream_error events must include non-empty string data.message.")
        elif self.event is StreamingEventType.STREAM_COMPLETE:
            finish_reason = self.data.get("finish_reason")
            if not isinstance(finish_reason, str) or not finish_reason.strip():
                raise ValueError(
                    "stream_complete events must include non-empty string data.finish_reason."
                )
        return self

    @property
    def is_terminal(self) -> bool:
        """Return True if this event ends the stream lifecycle."""
        return self.event in TERMINAL_STREAM_EVENTS
