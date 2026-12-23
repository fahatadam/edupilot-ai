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
    tool_use_prompt_tokens: StrictInt | None = Field(default=None, ge=0)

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


def _newer_count(previous: int | None, latest: int | None) -> int | None:
    return latest if latest is not None else previous


def merge_cumulative_usage(
    previous: TokenUsage | None,
    latest: TokenUsage | None,
) -> TokenUsage | None:
    """Merge cumulative streaming usage snapshots without summing or double counting.

    Providers such as Gemini report cumulative usage that may omit previously
    reported fields on later chunks. Newer non-null values win; missing fields fall
    back to the prior snapshot. Contradictory derived fields are dropped rather than
    fabricating values or discarding valid token counts. Providers that report
    incremental deltas must accumulate them in their adapter before mapping to
    `TokenUsage`. No field is fabricated when both snapshots omit it.
    """
    if previous is None:
        return latest
    if latest is None:
        return previous
    prompt = _newer_count(previous.prompt_tokens, latest.prompt_tokens)
    completion = _newer_count(previous.completion_tokens, latest.completion_tokens)
    total = _newer_count(previous.total_tokens, latest.total_tokens)
    cached = _newer_count(previous.cached_tokens, latest.cached_tokens)
    reasoning = _newer_count(previous.reasoning_tokens, latest.reasoning_tokens)
    tool_use = _newer_count(previous.tool_use_prompt_tokens, latest.tool_use_prompt_tokens)
    if cached is not None and prompt is not None and cached > prompt:
        cached = None
    if (
        total is not None
        and (prompt is not None or completion is not None)
        and total < (prompt or 0) + (completion or 0)
    ):
        total = None
    return TokenUsage(
        prompt_tokens=prompt,
        completion_tokens=completion,
        total_tokens=total,
        cached_tokens=cached,
        reasoning_tokens=reasoning,
        tool_use_prompt_tokens=tool_use,
    )
