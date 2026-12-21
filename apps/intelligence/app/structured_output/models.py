"""Reusable schema registration and validated structured-output result models."""

from __future__ import annotations

import re
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.llm.contracts import (
    FinishReason,
    StructuredOutputFormat,
    StructuredOutputSpec,
    StructuredValidationStatus,
    TokenUsage,
    validate_json_schema_definition,
)

_SCHEMA_ID_RE = re.compile(r"^[a-z][a-z0-9_.-]{1,119}$")


class RegisteredOutputSchema(BaseModel):
    """Named, reusable JSON Schema definition registered for structured AI responses."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    schema_id: str = Field(min_length=2, max_length=120)
    schema_name: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=1_000)
    json_schema: dict[str, Any]
    strict: bool = True

    @field_validator("schema_id")
    @classmethod
    def _check_schema_id(cls, value: str) -> str:
        if ".." in value or not _SCHEMA_ID_RE.fullmatch(value):
            raise ValueError(
                "schema_id must be 2-120 lowercase alphanumeric, '.', '_' or '-' characters."
            )
        return value

    @field_validator("json_schema")
    @classmethod
    def _check_json_schema(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_json_schema_definition(value, path="json_schema")

    def to_output_spec(self) -> StructuredOutputSpec:
        """Convert into Task 05 StructuredOutputSpec."""
        return StructuredOutputSpec(
            output_format=StructuredOutputFormat.JSON_SCHEMA,
            schema_name=self.schema_name,
            description=self.description,
            json_schema=self.json_schema,
            strict=self.strict,
        )


class ValidatedStructuredResult(BaseModel):
    """Locally validated structured JSON output returned to application services."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    schema_id: str | None = None
    schema_name: str | None = None
    data: dict[str, Any] | list[Any]
    raw_text: str = Field(min_length=1)
    provider: str = Field(min_length=1, max_length=64)
    model: str = Field(min_length=1, max_length=200)
    finish_reason: FinishReason = FinishReason.UNKNOWN
    validation_status: StructuredValidationStatus
    usage: TokenUsage | None = None
    request_id: str | None = None
    latency_ms: float | None = None
