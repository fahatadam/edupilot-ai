"""Provider-independent asynchronous streaming event contracts."""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.llm.contracts.generation import FinishReason, TokenUsage
from app.llm.exceptions.provider import ProviderErrorCategory


class StreamEventType(StrEnum):
    """Lifecycle events emitted by LLMProvider.stream()."""

    STARTED = "started"
    TEXT_DELTA = "text_delta"
    COMPLETED = "completed"
    ERROR = "error"


class StreamEvent(BaseModel):
    """Normalized incremental chunk or lifecycle signal from a streaming provider."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    event_type: StreamEventType
    provider: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=200)
    delta: str | None = None
    finish_reason: FinishReason | None = None
    usage: TokenUsage | None = None
    error_category: ProviderErrorCategory | None = None
    error_message: str | None = None
    metadata: dict[str, object] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_event_fields(self) -> "StreamEvent":
        if self.event_type is StreamEventType.TEXT_DELTA and self.delta is None:
            raise ValueError("TEXT_DELTA stream events must include delta text")
        if self.event_type is StreamEventType.ERROR and (
            self.error_category is None or not self.error_message
        ):
            raise ValueError("ERROR stream events must include error_category and error_message")
        return self
