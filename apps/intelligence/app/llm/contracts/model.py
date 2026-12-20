"""Provider-independent model metadata representation."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

from app.llm.capabilities.definitions import ProviderCapabilities
from app.llm.contracts.common import (
    validate_model_identifier,
    validate_provider_identifier,
    validate_safe_metadata_dict,
)
from app.llm.contracts.enums import ModelStatus


class ModelMetadata(BaseModel):
    """Normalized metadata describing a model without vendor-specific assumptions."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    model_id: str = Field(min_length=1, max_length=200)
    provider_id: str = Field(min_length=1, max_length=64)
    display_name: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1_000)
    context_window_tokens: StrictInt | None = Field(default=None, ge=1)
    max_output_tokens: StrictInt | None = Field(default=None, ge=1)
    capabilities: ProviderCapabilities = Field(default_factory=ProviderCapabilities)
    status: ModelStatus = ModelStatus.UNKNOWN
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("provider_id")
    @classmethod
    def _check_provider_id(cls, value: str) -> str:
        return validate_provider_identifier(value)

    @field_validator("model_id")
    @classmethod
    def _check_model_id(cls, value: str) -> str:
        return validate_model_identifier(value)

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="model_metadata.metadata")

    @model_validator(mode="after")
    def _check_token_bounds(self) -> ModelMetadata:
        if (
            self.context_window_tokens is not None
            and self.max_output_tokens is not None
            and self.max_output_tokens > self.context_window_tokens
        ):
            raise ValueError(
                "max_output_tokens cannot exceed context_window_tokens on ModelMetadata."
            )
        return self
