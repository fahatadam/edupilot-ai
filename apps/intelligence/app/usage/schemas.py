"""Normalized usage, pricing, cost, and monitoring record schemas.

All schemas are provider-independent and exclude prompts, responses, student
identifiers, credentials, and raw provider SDK objects.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from datetime import UTC, date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Any, Literal
from uuid import UUID, uuid4

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictInt,
    computed_field,
    field_validator,
    model_validator,
)

from app.llm.contracts import (
    TokenUsage,
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
    validate_safe_metadata_dict,
)

_FEATURE_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,79}$")
_SAFE_CATEGORY_RE = re.compile(r"^[a-z][a-z0-9_]{0,63}$")
_PRICING_VERSION_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$")
_CURRENCY_RE = re.compile(r"^[A-Z]{3}$")
_DEDUP_KEY_RE = re.compile(r"^[A-Za-z0-9._:|@/-]{1,256}$")
_ATTRIBUTION_METADATA_KEYS = frozenset(
    {
        "prompt_id",
        "prompt_version",
        "prompt_category",
        "model_version",
        "structured_output_format",
        "request_type",
    }
)
_SAFE_ATTRIBUTION_VALUE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:/+-]{0,127}$")


class UsageSource(StrEnum):
    """Provenance of a normalized token-usage observation."""

    PROVIDER_REPORTED = "provider_reported"
    ESTIMATED = "estimated"
    UNAVAILABLE = "unavailable"


class RequestOutcome(StrEnum):
    """Standardized final outcomes for model interactions."""

    SUCCESS = "success"
    FAILED = "failed"
    TIMEOUT = "timeout"
    CANCELLED = "cancelled"
    RATE_LIMITED = "rate_limited"
    QUOTA_EXCEEDED = "quota_exceeded"
    PROVIDER_UNAVAILABLE = "provider_unavailable"
    PARTIAL_SUCCESS = "partial_success"


class OperationType(StrEnum):
    """Application-level LLM operation category."""

    GENERATE = "generate"
    GENERATE_STRUCTURED = "generate_structured"
    STREAM = "stream"
    LEGACY_GENERATE = "legacy_generate"


class StreamingStatus(StrEnum):
    """Completion state for streaming requests."""

    COMPLETED = "completed"
    INTERRUPTED = "interrupted"
    CANCELLED = "cancelled"


class PricingUnit(StrEnum):
    """Supported model pricing units."""

    PER_TOKEN = "per_token"
    PER_THOUSAND_TOKENS = "per_thousand_tokens"
    PER_MILLION_TOKENS = "per_million_tokens"


class CostUnavailableReason(StrEnum):
    """Reason an estimated cost could not be produced."""

    UNKNOWN_MODEL_PRICING = "unknown_model_pricing"
    MISSING_TOKEN_USAGE = "missing_token_usage"
    MISSING_INPUT_TOKENS = "missing_input_tokens"
    MISSING_OUTPUT_TOKENS = "missing_output_tokens"


def _validate_token_instant(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("Timestamps must be timezone-aware.")
    return value.astimezone(UTC)


def _validate_operational_metadata(
    value: dict[str, Any],
    *,
    field_name: str,
) -> dict[str, Any]:
    validated = validate_safe_metadata_dict(value, field_name=field_name)
    for key, item in validated.items():
        if not isinstance(item, (str, int, float, bool, type(None))):
            raise ValueError(  # noqa: TRY004 - Pydantic converts ValueError to ValidationError.
                f"{field_name}['{key}'] must be a primitive operational value."
            )
        if isinstance(item, str) and len(item) > 256:
            raise ValueError(f"{field_name}['{key}'] exceeds 256 characters.")
    return validated


def sanitize_attribution_metadata(raw: Mapping[str, object]) -> dict[str, str]:
    """Return only allowlisted, bounded, non-sensitive attribution metadata values."""
    cleaned: dict[str, str] = {}
    for key, value in raw.items():
        if not isinstance(key, str) or key not in _ATTRIBUTION_METADATA_KEYS:
            continue
        if not isinstance(value, str):
            continue
        stripped = value.strip()
        if _SAFE_ATTRIBUTION_VALUE_RE.fullmatch(stripped):
            cleaned[key] = stripped
    return cleaned


class ModelPricing(BaseModel):
    """Versioned pricing definition for one provider/model pair."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    provider: str = Field(min_length=1, max_length=64)
    model: str = Field(min_length=1, max_length=200)
    currency: str = Field(min_length=3, max_length=3)
    pricing_unit: PricingUnit = PricingUnit.PER_MILLION_TOKENS
    input_price: Decimal = Field(ge=0, allow_inf_nan=False)
    output_price: Decimal = Field(ge=0, allow_inf_nan=False)
    cached_input_price: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    reasoning_price: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    tool_use_prompt_price: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    effective_date: date
    version: str = Field(min_length=1, max_length=64)

    @field_validator("provider")
    @classmethod
    def _check_provider(cls, value: str) -> str:
        return validate_provider_identifier(value)

    @field_validator("model")
    @classmethod
    def _check_model(cls, value: str) -> str:
        return validate_model_identifier(value)

    @field_validator("currency")
    @classmethod
    def _check_currency(cls, value: str) -> str:
        normalized = value.upper()
        if not _CURRENCY_RE.fullmatch(normalized):
            raise ValueError("currency must be a three-letter ISO-style code such as USD.")
        return normalized

    @field_validator("version")
    @classmethod
    def _check_version(cls, value: str) -> str:
        if not _PRICING_VERSION_RE.fullmatch(value):
            raise ValueError("Pricing version contains unsupported characters.")
        return value


class CostEstimate(BaseModel):
    """Locally estimated model cost. Never represents an actual provider invoice.

    `complete` is False when a token category is present but lacks a dedicated
    configured rate. `unpriced_categories` lists categories excluded from the total,
    or `cached_input_discount` when cached tokens were conservatively priced at the
    standard input rate because no cached-input price is configured.
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    available: bool
    complete: bool = False
    currency: str | None = None
    input_cost: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    output_cost: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    cached_input_cost: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    reasoning_cost: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    tool_use_prompt_cost: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    total_cost: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)
    pricing_version: str | None = Field(default=None, min_length=1, max_length=64)
    pricing_effective_date: date | None = None
    reason: CostUnavailableReason | None = None
    unpriced_categories: tuple[str, ...] = Field(default=())
    is_estimate: Literal[True] = True

    @model_validator(mode="after")
    def _check_cost_availability(self) -> CostEstimate:
        if self.available and self.total_cost is None:
            raise ValueError("Available cost estimates must include total_cost.")
        if not self.available and self.total_cost is not None:
            raise ValueError("Unavailable cost estimates cannot include total_cost.")
        if self.available and self.reason is not None:
            raise ValueError("Available cost estimates cannot include an unavailable reason.")
        if not self.available and self.reason is None:
            raise ValueError("Unavailable cost estimates must explain why cost is unavailable.")
        return self


class UsageObservation(BaseModel):
    """Provider-independent input used to create one usage record."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    request_id: str = Field(min_length=1, max_length=128)
    provider: str = Field(min_length=1, max_length=64)
    model: str = Field(min_length=1, max_length=200)
    operation: OperationType
    started_at: datetime
    completed_at: datetime
    latency_ms: float = Field(ge=0.0, allow_inf_nan=False)
    provider_started_at: datetime | None = None
    provider_completed_at: datetime | None = None
    provider_latency_ms: float | None = Field(default=None, ge=0.0, allow_inf_nan=False)
    first_token_at: datetime | None = None
    time_to_first_token_ms: float | None = Field(
        default=None,
        ge=0.0,
        allow_inf_nan=False,
    )
    outcome: RequestOutcome = RequestOutcome.FAILED
    error_category: str | None = Field(default=None, max_length=64)
    usage: TokenUsage | None = None
    usage_source: UsageSource = UsageSource.UNAVAILABLE
    feature: str | None = Field(default=None, max_length=80)
    module: str | None = Field(default=None, max_length=80)
    retry_count: StrictInt = Field(default=0, ge=0, le=100)
    attempt: StrictInt | None = Field(default=None, ge=1, le=101)
    finish_reason: str | None = Field(default=None, max_length=64)
    streaming_status: StreamingStatus | None = None
    tool_call_count: StrictInt = Field(default=0, ge=0, le=10_000)
    workflow_id: str | None = Field(default=None, max_length=128)
    tool_call_cycle: StrictInt | None = Field(default=None, ge=1, le=1_000)
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("request_id")
    @classmethod
    def _check_request_id(cls, value: str) -> str:
        return validate_request_identifier(value)

    @field_validator("provider")
    @classmethod
    def _check_provider(cls, value: str) -> str:
        return validate_provider_identifier(value)

    @field_validator("model")
    @classmethod
    def _check_model(cls, value: str) -> str:
        return validate_model_identifier(value)

    @field_validator("started_at", "completed_at", "provider_started_at")
    @classmethod
    def _check_required_times(cls, value: datetime | None) -> datetime | None:
        return _validate_token_instant(value) if value is not None else None

    @field_validator("provider_completed_at", "first_token_at")
    @classmethod
    def _check_optional_times(cls, value: datetime | None) -> datetime | None:
        return _validate_token_instant(value) if value is not None else None

    @field_validator("feature", "module")
    @classmethod
    def _check_feature(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().lower()
        if not _FEATURE_RE.fullmatch(cleaned):
            raise ValueError("Feature/module identifiers must be safe lowercase slugs.")
        return cleaned

    @field_validator("error_category", "finish_reason")
    @classmethod
    def _check_category(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().lower()
        if not _SAFE_CATEGORY_RE.fullmatch(cleaned):
            raise ValueError("Category values must be safe lowercase underscore identifiers.")
        return cleaned

    @field_validator("workflow_id")
    @classmethod
    def _check_workflow_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", cleaned):
            raise ValueError("workflow_id must be a safe 1-128 character identifier.")
        return cleaned

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return _validate_operational_metadata(value, field_name="usage_observation.metadata")

    @model_validator(mode="after")
    def _check_time_order(self) -> UsageObservation:
        if self.completed_at < self.started_at:
            raise ValueError("completed_at cannot be earlier than started_at.")
        return self


class UsageRecord(BaseModel):
    """Persistable, privacy-conscious record of one model interaction."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    record_id: UUID = Field(default_factory=uuid4)
    deduplication_key: str = Field(min_length=1, max_length=256)
    request_id: str = Field(min_length=1, max_length=128)
    provider: str = Field(min_length=1, max_length=64)
    model: str = Field(min_length=1, max_length=200)
    feature: str = Field(min_length=1, max_length=80)
    module: str | None = Field(default=None, max_length=80)
    environment: str | None = Field(default=None, max_length=32)
    operation: OperationType
    started_at: datetime
    completed_at: datetime
    timestamp: datetime
    provider_started_at: datetime | None = None
    provider_completed_at: datetime | None = None
    first_token_at: datetime | None = None
    latency_ms: float = Field(ge=0.0, allow_inf_nan=False)
    provider_latency_ms: float | None = Field(default=None, ge=0.0, allow_inf_nan=False)
    time_to_first_token_ms: float | None = Field(
        default=None,
        ge=0.0,
        allow_inf_nan=False,
    )
    usage: TokenUsage | None = None
    usage_source: UsageSource = UsageSource.UNAVAILABLE
    cost: CostEstimate
    outcome: RequestOutcome
    error_category: str | None = Field(default=None, max_length=64)
    retry_count: StrictInt = Field(default=0, ge=0, le=100)
    attempt: StrictInt = Field(default=1, ge=1, le=101)
    finish_reason: str | None = Field(default=None, max_length=64)
    streaming_status: StreamingStatus | None = None
    tool_call_count: StrictInt = Field(default=0, ge=0, le=10_000)
    workflow_id: str | None = Field(default=None, max_length=128)
    tool_call_cycle: StrictInt | None = Field(default=None, ge=1, le=1_000)
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("deduplication_key")
    @classmethod
    def _check_deduplication_key(cls, value: str) -> str:
        if not _DEDUP_KEY_RE.fullmatch(value):
            raise ValueError("deduplication_key contains unsupported characters.")
        return value

    @field_validator("request_id")
    @classmethod
    def _check_request_id(cls, value: str) -> str:
        return validate_request_identifier(value)

    @field_validator("provider")
    @classmethod
    def _check_provider(cls, value: str) -> str:
        return validate_provider_identifier(value)

    @field_validator("model")
    @classmethod
    def _check_model(cls, value: str) -> str:
        return validate_model_identifier(value)

    @field_validator("feature", "module")
    @classmethod
    def _check_feature(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().lower()
        if not _FEATURE_RE.fullmatch(cleaned):
            raise ValueError("Feature/module identifiers must be safe lowercase slugs.")
        return cleaned

    @field_validator("environment")
    @classmethod
    def _check_environment(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().lower()
        if not _FEATURE_RE.fullmatch(cleaned):
            raise ValueError("Environment must be a safe lowercase identifier.")
        return cleaned

    @field_validator("error_category", "finish_reason")
    @classmethod
    def _check_category(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().lower()
        if not _SAFE_CATEGORY_RE.fullmatch(cleaned):
            raise ValueError("Category values must be safe lowercase underscore identifiers.")
        return cleaned

    @field_validator("workflow_id")
    @classmethod
    def _check_workflow_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", cleaned):
            raise ValueError("workflow_id must be a safe 1-128 character identifier.")
        return cleaned

    @field_validator(
        "started_at",
        "completed_at",
        "timestamp",
        "provider_started_at",
        "provider_completed_at",
        "first_token_at",
    )
    @classmethod
    def _check_times(cls, value: datetime | None) -> datetime | None:
        return _validate_token_instant(value) if value is not None else None

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return _validate_operational_metadata(value, field_name="usage_record.metadata")

    @model_validator(mode="after")
    def _check_record_invariants(self) -> UsageRecord:
        if self.completed_at < self.started_at:
            raise ValueError("completed_at cannot be earlier than started_at.")
        if self.usage is None and self.usage_source is not UsageSource.UNAVAILABLE:
            raise ValueError("usage_source must be 'unavailable' when usage is missing.")
        if self.usage is not None and self.usage_source is UsageSource.UNAVAILABLE:
            raise ValueError("usage_source must identify provided token usage.")
        return self

    @computed_field  # type: ignore[prop-decorator]
    @property
    def usage_metadata_available(self) -> bool:
        """True when at least one provider-reported or estimated token count is present."""
        return self.usage is not None and any(
            value is not None
            for value in (
                self.usage.prompt_tokens,
                self.usage.completion_tokens,
                self.usage.total_tokens,
                self.usage.cached_tokens,
                self.usage.reasoning_tokens,
                self.usage.tool_use_prompt_tokens,
            )
        )

    @computed_field  # type: ignore[prop-decorator]
    @property
    def usage_complete(self) -> bool:
        """True only when input, output, and total token counts were all reported."""
        return (
            self.usage is not None
            and self.usage.prompt_tokens is not None
            and self.usage.completion_tokens is not None
            and self.usage.total_tokens is not None
        )

    @property
    def is_success(self) -> bool:
        return self.outcome is RequestOutcome.SUCCESS
