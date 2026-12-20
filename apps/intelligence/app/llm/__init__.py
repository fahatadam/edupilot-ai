"""Provider-independent LLM abstraction layer for EduPilot AI.

Contains zero vendor SDK imports. Concrete adapters (Task 03) and the centralized
LLM manager / registry (Task 04) implement and consume these contracts.
"""

from app.llm.capabilities import (
    CapabilitySupport,
    ProviderCapabilities,
    ProviderCapability,
)
from app.llm.contracts import (
    ChatMessage,
    FinishReason,
    GenerationConfig,
    GenerationRequest,
    GenerationResponse,
    MessageRole,
    ModelMetadata,
    ModelStatus,
    StreamEvent,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputResponse,
    StructuredOutputSpec,
    TokenUsage,
)
from app.llm.exceptions import (
    InvalidGenerationRequestError,
    InvalidModelConfigurationError,
    InvalidProviderResponseError,
    ProviderAuthenticationError,
    ProviderError,
    ProviderErrorCategory,
    ProviderExecutionError,
    ProviderRateLimitError,
    ProviderTimeoutError,
    UnsupportedCapabilityError,
)
from app.llm.interfaces import LLMProvider

__all__ = [
    "CapabilitySupport",
    "ChatMessage",
    "FinishReason",
    "GenerationConfig",
    "GenerationRequest",
    "GenerationResponse",
    "InvalidGenerationRequestError",
    "InvalidModelConfigurationError",
    "InvalidProviderResponseError",
    "LLMProvider",
    "MessageRole",
    "ModelMetadata",
    "ModelStatus",
    "ProviderAuthenticationError",
    "ProviderCapabilities",
    "ProviderCapability",
    "ProviderError",
    "ProviderErrorCategory",
    "ProviderExecutionError",
    "ProviderRateLimitError",
    "ProviderTimeoutError",
    "StreamEvent",
    "StreamEventType",
    "StructuredOutputFormat",
    "StructuredOutputResponse",
    "StructuredOutputSpec",
    "TokenUsage",
    "UnsupportedCapabilityError",
]
