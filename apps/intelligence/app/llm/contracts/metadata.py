"""Sanitized generation response metadata schema."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictInt, field_validator

from app.llm.contracts.common import (
    CONTRACT_SCHEMA_VERSION,
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
    validate_safe_metadata_dict,
)

FiniteNumber = StrictFloat | StrictInt


class ResponseMetadata(BaseModel):
    """Structured diagnostic metadata associated with an LLM generation response.

    Never stores student PII, full prompts, or provider API keys.
    """

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    provider_id: str = Field(min_length=1, max_length=64)
    model_id: str = Field(min_length=1, max_length=200)
    request_id: str | None = Field(default=None, min_length=1, max_length=128)
    latency_ms: FiniteNumber | None = Field(default=None, ge=0.0, allow_inf_nan=False)
    model_version: str | None = Field(default=None, min_length=1, max_length=200)
    provider_finish_reason: str | None = Field(default=None, min_length=1, max_length=120)
    schema_version: str = Field(default=CONTRACT_SCHEMA_VERSION, min_length=1, max_length=20)
    extra: dict[str, Any] = Field(default_factory=dict)

    @field_validator("provider_id")
    @classmethod
    def _check_provider_id(cls, value: str) -> str:
        return validate_provider_identifier(value)

    @field_validator("model_id")
    @classmethod
    def _check_model_id(cls, value: str) -> str:
        return validate_model_identifier(value)

    @field_validator("request_id")
    @classmethod
    def _check_request_id(cls, value: str | None) -> str | None:
        return validate_request_identifier(value) if value is not None else None

    @field_validator("extra")
    @classmethod
    def _check_extra(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="response_metadata.extra")
