"""Provider-independent tool declaration and normalized tool-call request schemas."""

from __future__ import annotations

import re
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.llm.contracts.common import ensure_json_safe_value
from app.llm.contracts.structured_output import validate_json_schema_definition

_TOOL_NAME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9_]{0,63}$")
_TOOL_CALL_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")


def validate_tool_name(value: str) -> str:
    """Validate a canonical function/tool identifier compatible across LLM providers."""
    cleaned = value.strip()
    if not _TOOL_NAME_RE.fullmatch(cleaned):
        raise ValueError(
            "Tool name must start with a letter and contain 1-64 alphanumeric or '_' characters."
        )
    return cleaned


def validate_tool_call_id(value: str) -> str:
    """Validate a normalized tool-call correlation identifier."""
    cleaned = value.strip()
    if not _TOOL_CALL_ID_RE.fullmatch(cleaned):
        raise ValueError(
            "tool_call_id must be 1-128 alphanumeric, '.', '_', ':' or '-' characters."
        )
    return cleaned


class ToolDeclaration(BaseModel):
    """Provider-independent tool/function declaration passed to LLMProvider."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=64)
    description: str = Field(min_length=1, max_length=1_000)
    parameters_schema: dict[str, Any]

    @field_validator("name")
    @classmethod
    def _check_name(cls, value: str) -> str:
        return validate_tool_name(value)

    @field_validator("parameters_schema")
    @classmethod
    def _check_parameters_schema(cls, value: dict[str, Any]) -> dict[str, Any]:
        validated = validate_json_schema_definition(value, path="parameters_schema")
        if validated.get("type") not in (None, "object"):
            raise ValueError("Tool parameters_schema root type must be 'object'.")
        return validated


class ToolCallRequest(BaseModel):
    """Normalized model-requested tool invocation (never implies execution permission)."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    tool_call_id: str = Field(min_length=1, max_length=128)
    tool_name: str = Field(min_length=1, max_length=64)
    arguments: dict[str, Any] = Field(default_factory=dict)

    @field_validator("tool_call_id")
    @classmethod
    def _check_call_id(cls, value: str) -> str:
        return validate_tool_call_id(value)

    @field_validator("tool_name")
    @classmethod
    def _check_tool_name(cls, value: str) -> str:
        return validate_tool_name(value)

    @field_validator("arguments")
    @classmethod
    def _check_arguments(cls, value: dict[str, Any]) -> dict[str, Any]:
        checked = ensure_json_safe_value(value, path="tool_call.arguments")
        assert isinstance(checked, dict)
        return checked
