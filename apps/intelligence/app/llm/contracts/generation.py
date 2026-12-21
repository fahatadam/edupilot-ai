"""Standardized provider-independent text generation request contract."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.llm.contracts.common import (
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
    validate_safe_metadata_dict,
)
from app.llm.contracts.configuration import GenerationConfig
from app.llm.contracts.enums import (
    FinishReason,
    MessageRole,
    ResponseFormatType,
    StructuredOutputFormat,
    ToolChoiceMode,
)
from app.llm.contracts.messages import ChatMessage, validate_conversation_history
from app.llm.contracts.responses import GenerationResponse
from app.llm.contracts.structured_output import StructuredOutputSpec
from app.llm.contracts.tools import ToolDeclaration, validate_tool_name
from app.llm.contracts.usage import TokenUsage


class GenerationRequest(BaseModel):
    """Standardized input passed to LLMManager and any LLMProvider implementation.

    Note on security boundaries:
    - Never carries API keys, bearer tokens, or student authorization proofs.
    - Request-level `provider` and `model` remain subject to centralized LLMManager
      registration, readiness, and `allowed_models` policy enforcement.
    """

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    prompt: str = Field(min_length=1, max_length=100_000)
    system_instruction: str | None = Field(default=None, min_length=1, max_length=32_000)
    history: tuple[ChatMessage, ...] = Field(default=(), max_length=50)
    provider: str | None = Field(default=None, min_length=1, max_length=64)
    model: str | None = Field(default=None, min_length=1, max_length=200)
    config: GenerationConfig = Field(default_factory=GenerationConfig)
    structured_output: StructuredOutputSpec | None = None
    tools: tuple[ToolDeclaration, ...] = Field(default=(), max_length=32)
    tool_choice: ToolChoiceMode | None = None
    allowed_tool_names: tuple[str, ...] = Field(default=(), max_length=32)
    request_id: str | None = Field(default=None, min_length=1, max_length=128)
    metadata: dict[str, str] = Field(default_factory=dict)

    @field_validator("provider")
    @classmethod
    def _check_provider(cls, value: str | None) -> str | None:
        return validate_provider_identifier(value) if value is not None else None

    @field_validator("model")
    @classmethod
    def _check_model(cls, value: str | None) -> str | None:
        return validate_model_identifier(value) if value is not None else None

    @field_validator("request_id")
    @classmethod
    def _check_request_id(cls, value: str | None) -> str | None:
        return validate_request_identifier(value) if value is not None else None

    @field_validator("history")
    @classmethod
    def _check_history_sequence(
        cls,
        value: tuple[ChatMessage, ...],
    ) -> tuple[ChatMessage, ...]:
        return validate_conversation_history(value)

    @field_validator("allowed_tool_names")
    @classmethod
    def _check_allowed_tool_names(cls, value: tuple[str, ...]) -> tuple[str, ...]:
        return tuple(validate_tool_name(item) for item in value)

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, str]) -> dict[str, str]:
        validate_safe_metadata_dict(value, field_name="request.metadata")
        for key, item in value.items():
            if len(item) > 2_000:
                raise ValueError(f"request.metadata['{key}'] exceeds 2000 characters.")
        return value

    @model_validator(mode="after")
    def _check_response_format_consistency(self) -> GenerationRequest:
        explicit_cfg_fields = self.config.explicit_parameter_names()
        fmt = self.config.response_format

        if self.structured_output is not None and "response_format" in explicit_cfg_fields:
            if fmt is ResponseFormatType.TEXT:
                raise ValueError(
                    "Conflicting request configuration: config.response_format='text' "
                    "cannot be combined with structured_output."
                )
            if (
                fmt is ResponseFormatType.JSON_OBJECT
                and self.structured_output.output_format is StructuredOutputFormat.JSON_SCHEMA
            ) or (
                fmt is ResponseFormatType.JSON_SCHEMA
                and self.structured_output.output_format is StructuredOutputFormat.JSON_OBJECT
            ):
                raise ValueError(
                    "Conflicting request configuration: config.response_format does not match "
                    "structured_output.output_format."
                )

        if fmt is ResponseFormatType.JSON_SCHEMA and self.structured_output is None:
            raise ValueError(
                "config.response_format='json_schema' requires a structured_output specification."
            )

        if self.tools:
            declared_names = [tool.name for tool in self.tools]
            if len(set(declared_names)) != len(declared_names):
                raise ValueError("Duplicate tool declarations in GenerationRequest.tools.")
            if self.allowed_tool_names:
                unknown = sorted(set(self.allowed_tool_names) - set(declared_names))
                if unknown:
                    raise ValueError(
                        f"allowed_tool_names references undeclared tools: {', '.join(unknown)}."
                    )
        elif self.allowed_tool_names:
            raise ValueError(
                "allowed_tool_names requires matching entries in GenerationRequest.tools."
            )

        return self


__all__ = [
    "ChatMessage",
    "FinishReason",
    "GenerationConfig",
    "GenerationRequest",
    "GenerationResponse",
    "MessageRole",
    "TokenUsage",
]
