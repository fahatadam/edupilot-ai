"""Provider-independent model metadata representation."""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field

from app.llm.capabilities.definitions import ProviderCapabilities


class ModelStatus(StrEnum):
    """Operational availability classification for a model definition."""

    AVAILABLE = "available"
    EXPERIMENTAL = "experimental"
    DEPRECATED = "deprecated"
    UNAVAILABLE = "unavailable"
    UNKNOWN = "unknown"


class ModelMetadata(BaseModel):
    """Normalized metadata describing a model without vendor-specific assumptions."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    model_id: str = Field(min_length=1, max_length=200)
    provider_id: str = Field(min_length=1, max_length=80)
    display_name: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1_000)
    context_window_tokens: int | None = Field(default=None, ge=1)
    max_output_tokens: int | None = Field(default=None, ge=1)
    capabilities: ProviderCapabilities = Field(default_factory=ProviderCapabilities)
    status: ModelStatus = ModelStatus.UNKNOWN
    metadata: dict[str, object] = Field(default_factory=dict)
