"""Provider-independent normalization of token usage metadata."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

from app.llm.contracts import TokenUsage
from app.usage.schemas import UsageSource

_FIELD_ALIASES: dict[str, tuple[str, ...]] = {
    "prompt_tokens": ("prompt_tokens", "input_tokens", "prompt_token_count"),
    "completion_tokens": ("completion_tokens", "output_tokens", "candidates_token_count"),
    "total_tokens": ("total_tokens", "total_token_count"),
    "cached_tokens": ("cached_tokens", "cached_input_tokens", "cached_content_token_count"),
    "reasoning_tokens": ("reasoning_tokens", "thoughts_token_count"),
    "tool_use_prompt_tokens": ("tool_use_prompt_tokens", "tool_use_prompt_token_count"),
}


@dataclass(frozen=True)
class CollectedUsage:
    """Normalized usage snapshot plus provenance information."""

    usage: TokenUsage | None
    source: UsageSource

    @property
    def available(self) -> bool:
        return self.usage is not None


def _safe_count(value: object) -> int | None:
    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
        return value
    return None


def _read_candidate(source: object, aliases: tuple[str, ...]) -> int | None:
    if isinstance(source, Mapping):
        for alias in aliases:
            if alias in source:
                parsed = _safe_count(source[alias])
                if parsed is not None:
                    return parsed
        return None
    for alias in aliases:
        if hasattr(source, alias):
            parsed = _safe_count(getattr(source, alias))
            if parsed is not None:
                return parsed
    return None


class UsageCollector:
    """Collects and validates normalized token usage from supported representations."""

    def collect(
        self,
        raw_usage: object,
        *,
        source: UsageSource | None = None,
    ) -> CollectedUsage:
        """Extract known token categories without exposing or mutating provider objects."""
        if raw_usage is None:
            return CollectedUsage(usage=None, source=UsageSource.UNAVAILABLE)

        if isinstance(raw_usage, TokenUsage):
            values = {
                "prompt_tokens": raw_usage.prompt_tokens,
                "completion_tokens": raw_usage.completion_tokens,
                "total_tokens": raw_usage.total_tokens,
                "cached_tokens": raw_usage.cached_tokens,
                "reasoning_tokens": raw_usage.reasoning_tokens,
                "tool_use_prompt_tokens": raw_usage.tool_use_prompt_tokens,
            }
        else:
            values = {
                field: _read_candidate(raw_usage, aliases)
                for field, aliases in _FIELD_ALIASES.items()
            }
            if all(value is None for value in values.values()):
                return CollectedUsage(usage=None, source=UsageSource.UNAVAILABLE)

        normalized = normalize_usage_values(**values)
        if normalized is None:
            return CollectedUsage(usage=None, source=UsageSource.UNAVAILABLE)
        resolved_source = source
        if resolved_source is None or resolved_source is UsageSource.UNAVAILABLE:
            resolved_source = UsageSource.PROVIDER_REPORTED
        return CollectedUsage(usage=normalized, source=resolved_source)

    def normalize(self, raw_usage: object) -> TokenUsage | None:
        """Return only the normalized `TokenUsage`, if available."""
        return self.collect(raw_usage).usage


def normalize_usage_values(
    *,
    prompt_tokens: int | None = None,
    completion_tokens: int | None = None,
    total_tokens: int | None = None,
    cached_tokens: int | None = None,
    reasoning_tokens: int | None = None,
    tool_use_prompt_tokens: int | None = None,
) -> TokenUsage | None:
    """Build a valid `TokenUsage`, dropping contradictory provider fields safely."""
    safe_prompt = _safe_count(prompt_tokens)
    safe_completion = _safe_count(completion_tokens)
    safe_total = _safe_count(total_tokens)
    safe_cached = _safe_count(cached_tokens)
    safe_reasoning = _safe_count(reasoning_tokens)
    safe_tool_use = _safe_count(tool_use_prompt_tokens)

    if all(
        value is None
        for value in (
            safe_prompt,
            safe_completion,
            safe_total,
            safe_cached,
            safe_reasoning,
            safe_tool_use,
        )
    ):
        return None
    if safe_cached is not None and safe_prompt is not None and safe_cached > safe_prompt:
        safe_cached = None
    if (
        safe_total is not None
        and (safe_prompt is not None or safe_completion is not None)
        and safe_total < (safe_prompt or 0) + (safe_completion or 0)
    ):
        safe_total = None

    return TokenUsage(
        prompt_tokens=safe_prompt,
        completion_tokens=safe_completion,
        total_tokens=safe_total,
        cached_tokens=safe_cached,
        reasoning_tokens=safe_reasoning,
        tool_use_prompt_tokens=safe_tool_use,
    )
