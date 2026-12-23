"""Provider-independent asynchronous streaming event contracts."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.llm.contracts.common import (
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
    validate_safe_metadata_dict,
)
from app.llm.contracts.enums import FinishReason, StreamEventType
from app.llm.contracts.tools import ToolCallRequest
from app.llm.contracts.usage import TokenUsage
from app.llm.exceptions.provider import ProviderErrorCategory


class StreamEvent(BaseModel):
    """Normalized incremental chunk or lifecycle signal from a streaming provider."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    event_type: StreamEventType
    provider: str = Field(min_length=1, max_length=64)
    model: str = Field(min_length=1, max_length=200)
    delta: str | None = None
    tool_calls: tuple[ToolCallRequest, ...] = Field(default=())
    finish_reason: FinishReason | None = None
    usage: TokenUsage | None = None
    request_id: str | None = Field(default=None, min_length=1, max_length=128)
    error_category: ProviderErrorCategory | None = None
    error_message: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("provider")
    @classmethod
    def _check_provider(cls, value: str) -> str:
        return validate_provider_identifier(value)

    @field_validator("model")
    @classmethod
    def _check_model(cls, value: str) -> str:
        return validate_model_identifier(value)

    @field_validator("request_id")
    @classmethod
    def _check_request_id(cls, value: str | None) -> str | None:
        return validate_request_identifier(value) if value is not None else None

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="stream_event.metadata")

    @model_validator(mode="after")
    def validate_event_fields(self) -> StreamEvent:
        if self.event_type is StreamEventType.TEXT_DELTA and self.delta is None:
            raise ValueError("TEXT_DELTA stream events must include delta text")
        if self.event_type is StreamEventType.TOOL_CALL and not self.tool_calls:
            raise ValueError("TOOL_CALL stream events must include at least one tool call")
        if self.event_type is StreamEventType.ERROR and (
            self.error_category is None or not self.error_message
        ):
            raise ValueError("ERROR stream events must include error_category and error_message")
        return self
