"""Provider-independent structured output request and response contracts."""

from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.llm.contracts.generation import FinishReason, TokenUsage


class StructuredOutputFormat(StrEnum):
    """Supported structured output serialization targets."""

    JSON_OBJECT = "json_object"
    JSON_SCHEMA = "json_schema"


class StructuredOutputSpec(BaseModel):
    """Describes the structured payload expected from generate_structured()."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    output_format: StructuredOutputFormat = StructuredOutputFormat.JSON_OBJECT
    schema_name: str | None = Field(default=None, min_length=1, max_length=120)
    json_schema: dict[str, Any] | None = None
    strict: bool = True


class StructuredOutputResponse(BaseModel):
    """Normalized structured response decoupled from vendor SDK types."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    raw_text: str = Field(min_length=1)
    parsed: dict[str, Any] | list[Any]
    provider: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=200)
    output_format: StructuredOutputFormat
    finish_reason: FinishReason = FinishReason.UNKNOWN
    usage: TokenUsage | None = None
    metadata: dict[str, object] = Field(default_factory=dict)
