"""Provider-independent token usage accounting contracts."""

from __future__ import annotations

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, StrictInt, model_validator


class TokenUsage(BaseModel):
    """Normalized token accounting returned when exposed by an LLM provider.

    Unavailable token counts remain `None` (never fabricated as `0`), allowing callers
    to distinguish genuine zero-token usage (e.g., `cached_tokens=0`) from omitted data.
    Supports both `prompt_tokens`/`completion_tokens` and `input_tokens`/`output_tokens`
    aliases on input while serializing canonical field names consistently.
    """

    model_config = ConfigDict(extra="forbid", frozen=True, populate_by_name=True)

    prompt_tokens: StrictInt | None = Field(
        default=None,
        ge=0,
        validation_alias=AliasChoices("prompt_tokens", "input_tokens"),
    )
    completion_tokens: StrictInt | None = Field(
        default=None,
        ge=0,
        validation_alias=AliasChoices("completion_tokens", "output_tokens"),
    )
    total_tokens: StrictInt | None = Field(default=None, ge=0)
    cached_tokens: StrictInt | None = Field(
        default=None,
        ge=0,
        validation_alias=AliasChoices("cached_tokens", "cached_input_tokens"),
    )
    reasoning_tokens: StrictInt | None = Field(default=None, ge=0)

    @property
    def input_tokens(self) -> int | None:
        """Alias view for input / prompt token count."""
        return self.prompt_tokens

    @property
    def output_tokens(self) -> int | None:
        """Alias view for output / completion token count."""
        return self.completion_tokens

    @model_validator(mode="after")
    def _validate_token_relationships(self) -> TokenUsage:
        if (
            self.cached_tokens is not None
            and self.prompt_tokens is not None
            and self.cached_tokens > self.prompt_tokens
        ):
            raise ValueError(
                f"cached_tokens ({self.cached_tokens}) cannot exceed "
                f"prompt_tokens ({self.prompt_tokens})."
            )

        if self.total_tokens is not None and (
            self.prompt_tokens is not None or self.completion_tokens is not None
        ):
            minimum_expected = (self.prompt_tokens or 0) + (self.completion_tokens or 0)
            if self.total_tokens < minimum_expected:
                raise ValueError(
                    f"total_tokens ({self.total_tokens}) cannot be less than "
                    f"prompt_tokens + completion_tokens ({minimum_expected})."
                )
        return self
