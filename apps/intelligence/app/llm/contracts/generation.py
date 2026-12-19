"""Provider-independent text generation request and response contracts."""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field


class MessageRole(StrEnum):
    """Normalized conversation turn roles (system instructions stay separate)."""

    USER = "user"
    ASSISTANT = "assistant"


class FinishReason(StrEnum):
    """Normalized completion reasons across LLM providers."""

    STOP = "stop"
    LENGTH = "length"
    SAFETY = "safety"
    TOOL_CALL = "tool_call"
    ERROR = "error"
    UNKNOWN = "unknown"


class ChatMessage(BaseModel):
    """Single conversation message inside history (forbids system-role injection)."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    role: MessageRole
    content: str = Field(min_length=1, max_length=12_000)


class GenerationConfig(BaseModel):
    """Normalized generation controls independent of vendor SDK config objects."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    max_output_tokens: int | None = Field(default=None, ge=1, le=65_536)
    top_p: float | None = Field(default=None, gt=0.0, le=1.0)
    top_k: int | None = Field(default=None, ge=1, le=1_000)
    stop_sequences: tuple[str, ...] = Field(default=(), max_length=16)


class TokenUsage(BaseModel):
    """Normalized token accounting returned when exposed by a provider."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    prompt_tokens: int | None = Field(default=None, ge=0)
    completion_tokens: int | None = Field(default=None, ge=0)
    total_tokens: int | None = Field(default=None, ge=0)
    cached_tokens: int | None = Field(default=None, ge=0)


class GenerationRequest(BaseModel):
    """Standardized input passed to any LLMProvider implementation."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    prompt: str = Field(min_length=1, max_length=100_000)
    system_instruction: str | None = Field(default=None, min_length=1, max_length=32_000)
    history: tuple[ChatMessage, ...] = Field(default=(), max_length=50)
    model: str | None = Field(default=None, min_length=1, max_length=200)
    config: GenerationConfig = Field(default_factory=GenerationConfig)
    metadata: dict[str, str] = Field(default_factory=dict)


class GenerationResponse(BaseModel):
    """Standardized output returned by any LLMProvider implementation."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    content: str = Field(min_length=1)
    provider: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=200)
    finish_reason: FinishReason = FinishReason.UNKNOWN
    usage: TokenUsage | None = None
    metadata: dict[str, object] = Field(default_factory=dict)
