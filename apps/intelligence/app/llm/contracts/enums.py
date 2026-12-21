"""Standardized, provider-independent categorical enums for LLM contracts."""

from enum import StrEnum


class MessageRole(StrEnum):
    """Normalized roles across system instructions, conversation turns, and tool outputs."""

    SYSTEM = "system"
    USER = "user"
    ASSISTANT = "assistant"
    TOOL = "tool"


class FinishReason(StrEnum):
    """Normalized generation completion categories across LLM providers.

    Maintains `SAFETY` (used by Gemini safety/recitation blocks and Task 02/03 consumers)
    alongside `CONTENT_FILTER` and `OTHER` for cross-provider interoperability.
    """

    STOP = "stop"
    LENGTH = "length"
    SAFETY = "safety"
    CONTENT_FILTER = "content_filter"
    TOOL_CALL = "tool_call"
    ERROR = "error"
    OTHER = "other"
    UNKNOWN = "unknown"

    @property
    def is_normal_completion(self) -> bool:
        """Return True only when generation finished normally without truncation or filtering."""
        return self is FinishReason.STOP

    @property
    def is_safety_related(self) -> bool:
        """Return True when generation was terminated by safety or content-filtering policies."""
        return self in (FinishReason.SAFETY, FinishReason.CONTENT_FILTER)

    @property
    def is_incomplete(self) -> bool:
        """Return True when output did not conclude via normal STOP or TOOL_CALL."""
        return self not in (FinishReason.STOP, FinishReason.TOOL_CALL)


class ResponseFormatType(StrEnum):
    """Requested output serialization mode on GenerationConfig."""

    TEXT = "text"
    JSON_OBJECT = "json_object"
    JSON_SCHEMA = "json_schema"


class StructuredOutputFormat(StrEnum):
    """Supported structured output serialization targets."""

    JSON_OBJECT = "json_object"
    JSON_SCHEMA = "json_schema"


class StructuredValidationStatus(StrEnum):
    """Indicates whether parsed structured output was validated against an explicit schema."""

    VALIDATED = "validated"
    PARSED_UNVALIDATED = "parsed_unvalidated"
    FAILED = "failed"


class ModelStatus(StrEnum):
    """Operational availability classification for a model definition."""

    AVAILABLE = "available"
    EXPERIMENTAL = "experimental"
    DEPRECATED = "deprecated"
    UNAVAILABLE = "unavailable"
    UNKNOWN = "unknown"


class StreamEventType(StrEnum):
    """Lifecycle events emitted by LLMProvider.stream()."""

    STARTED = "started"
    TEXT_DELTA = "text_delta"
    TOOL_CALL = "tool_call"
    COMPLETED = "completed"
    ERROR = "error"


class ToolChoiceMode(StrEnum):
    """Provider-independent tool selection policy for tool-enabled requests."""

    AUTO = "auto"
    ANY = "any"
    NONE = "none"
