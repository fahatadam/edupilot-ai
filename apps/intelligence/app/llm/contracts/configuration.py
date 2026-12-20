"""Standardized generation configuration and model parameter contracts."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictInt, field_validator

from app.llm.contracts.enums import ResponseFormatType

FiniteNumber = StrictFloat | StrictInt


class GenerationConfig(BaseModel):
    """Normalized generation controls independent of vendor SDK config objects.

    Omitted fields remain `None` (or empty `stop_sequences`) so adapters can distinguish
    between caller-omitted parameters and explicitly supplied overrides via
    `explicit_parameter_names()` / `model_fields_set`.
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    temperature: FiniteNumber | None = Field(default=None, ge=0.0, le=2.0, allow_inf_nan=False)
    max_output_tokens: StrictInt | None = Field(default=None, ge=1, le=65_536)
    top_p: FiniteNumber | None = Field(default=None, gt=0.0, le=1.0, allow_inf_nan=False)
    top_k: StrictInt | None = Field(default=None, ge=1, le=1_000)
    stop_sequences: tuple[str, ...] = Field(default=(), max_length=16)
    presence_penalty: FiniteNumber | None = Field(
        default=None,
        ge=-2.0,
        le=2.0,
        allow_inf_nan=False,
    )
    frequency_penalty: FiniteNumber | None = Field(
        default=None,
        ge=-2.0,
        le=2.0,
        allow_inf_nan=False,
    )
    seed: StrictInt | None = Field(default=None, ge=0)
    response_format: ResponseFormatType = ResponseFormatType.TEXT

    @field_validator("stop_sequences")
    @classmethod
    def _validate_stop_sequences(cls, sequences: tuple[str, ...]) -> tuple[str, ...]:
        seen: set[str] = set()
        for seq in sequences:
            if not seq or not seq.strip():
                raise ValueError("Stop sequences cannot contain empty or whitespace-only strings.")
            if len(seq) > 256:
                raise ValueError("Each stop sequence must be at most 256 characters.")
            if seq in seen:
                raise ValueError(f"Duplicate stop sequence '{seq}' is not permitted.")
            seen.add(seq)
        return sequences

    def explicit_parameter_names(self) -> frozenset[str]:
        """Return field names explicitly supplied when constructing GenerationConfig."""
        return frozenset(self.model_fields_set)

    def has_custom_parameters(self) -> bool:
        """Return True if any non-default generation tuning parameter is active."""
        return (
            self.temperature is not None
            or self.max_output_tokens is not None
            or self.top_p is not None
            or self.top_k is not None
            or len(self.stop_sequences) > 0
            or self.presence_penalty is not None
            or self.frequency_penalty is not None
            or self.seed is not None
        )
