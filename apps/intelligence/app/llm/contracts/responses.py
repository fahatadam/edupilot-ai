"""Standardized provider-independent generation response contracts."""

from __future__ import annotations

from typing import Any

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictFloat,
    StrictInt,
    field_validator,
    model_validator,
)

from app.llm.contracts.common import (
    ensure_json_safe_value,
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
    validate_safe_metadata_dict,
)
from app.llm.contracts.enums import FinishReason
from app.llm.contracts.metadata import ResponseMetadata
from app.llm.contracts.tools import ToolCallRequest
from app.llm.contracts.usage import TokenUsage

FiniteNumber = StrictFloat | StrictInt


class GenerationResponse(BaseModel):
    """Standardized output returned by any LLMProvider and the centralized LLMManager.

    Separates generated text (`content`), attribution (`provider`, `model`), completion
    state (`finish_reason`), token accounting (`usage`), optional parsed JSON
    (`structured_content`), correlation (`request_id`, `latency_ms`), and safe diagnostic
    `metadata`.
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    content: str = Field(default="")
    provider: str = Field(min_length=1, max_length=64)
    model: str = Field(min_length=1, max_length=200)
    finish_reason: FinishReason = FinishReason.UNKNOWN
    usage: TokenUsage | None = None
    tool_calls: tuple[ToolCallRequest, ...] = Field(default=())
    request_id: str | None = Field(default=None, min_length=1, max_length=128)
    latency_ms: FiniteNumber | None = Field(default=None, ge=0.0, allow_inf_nan=False)
    structured_content: dict[str, Any] | list[Any] | None = None
    response_metadata: ResponseMetadata | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)

    @property
    def has_tool_calls(self) -> bool:
        """Return True when the model returned one or more normalized tool-call requests."""
        return len(self.tool_calls) > 0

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
        return validate_safe_metadata_dict(value, field_name="response.metadata")

    @model_validator(mode="after")
    def _check_response_invariants(self) -> GenerationResponse:
        if not self.content.strip() and not self.tool_calls:
            raise ValueError(
                "GenerationResponse.content cannot be blank unless tool_calls are present."
            )
        if self.structured_content is not None:
            ensure_json_safe_value(self.structured_content, path="structured_content")
        return self

    def to_response_metadata(self) -> ResponseMetadata:
        """Return a normalized ResponseMetadata view for this generation response."""
        if self.response_metadata is not None:
            return self.response_metadata
        model_ver = self.metadata.get("model_version")
        raw_finish = self.metadata.get("provider_finish_reason")
        return ResponseMetadata(
            provider_id=self.provider,
            model_id=self.model,
            request_id=self.request_id,
            latency_ms=self.latency_ms,
            model_version=model_ver if isinstance(model_ver, str) and model_ver else None,
            provider_finish_reason=(
                raw_finish if isinstance(raw_finish, str) and raw_finish else None
            ),
            extra=self.metadata,
        )
