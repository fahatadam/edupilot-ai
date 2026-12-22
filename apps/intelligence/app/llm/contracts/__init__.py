"""Definitive provider-independent Pydantic v2 schema contracts for EduPilot AI."""

from app.llm.contracts.common import (
    CONTRACT_SCHEMA_VERSION,
    JsonPrimitive,
    JsonValue,
    ensure_json_safe_value,
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
    validate_safe_metadata_dict,
)
from app.llm.contracts.configuration import GenerationConfig
from app.llm.contracts.enums import (
    FinishReason,
    MessageRole,
    ModelStatus,
    ResponseFormatType,
    StreamEventType,
    StructuredOutputFormat,
    StructuredValidationStatus,
    ToolChoiceMode,
)
from app.llm.contracts.generation import GenerationRequest
from app.llm.contracts.messages import ChatMessage, LLMMessage, validate_conversation_history
from app.llm.contracts.metadata import ResponseMetadata
from app.llm.contracts.model import ModelMetadata
from app.llm.contracts.responses import GenerationResponse
from app.llm.contracts.streaming import StreamEvent
from app.llm.contracts.structured_output import (
    StructuredOutputResponse,
    StructuredOutputSpec,
    validate_json_schema_definition,
    validate_parsed_against_json_schema,
)
from app.llm.contracts.tools import (
    ToolCallRequest,
    ToolDeclaration,
    validate_tool_call_id,
    validate_tool_name,
)
from app.llm.contracts.usage import TokenUsage, merge_cumulative_usage

__all__ = [
    "CONTRACT_SCHEMA_VERSION",
    "ChatMessage",
    "FinishReason",
    "GenerationConfig",
    "GenerationRequest",
    "GenerationResponse",
    "JsonPrimitive",
    "JsonValue",
    "LLMMessage",
    "MessageRole",
    "ModelMetadata",
    "ModelStatus",
    "ResponseFormatType",
    "ResponseMetadata",
    "StreamEvent",
    "StreamEventType",
    "StructuredOutputFormat",
    "StructuredOutputResponse",
    "StructuredOutputSpec",
    "StructuredValidationStatus",
    "TokenUsage",
    "ToolCallRequest",
    "ToolChoiceMode",
    "ToolDeclaration",
    "ensure_json_safe_value",
    "merge_cumulative_usage",
    "validate_conversation_history",
    "validate_json_schema_definition",
    "validate_model_identifier",
    "validate_parsed_against_json_schema",
    "validate_provider_identifier",
    "validate_request_identifier",
    "validate_safe_metadata_dict",
    "validate_tool_call_id",
    "validate_tool_name",
]
