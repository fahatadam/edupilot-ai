"""Provider-independent LLM abstraction layer and centralized gateway for EduPilot AI.

Contains zero vendor SDK imports. Concrete adapters (Task 03) live under
`app.llm.providers.*` and are coordinated through `LLMManager` (Task 04).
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
from app.llm.dependencies import build_llm_manager, get_llm_manager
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
from app.llm.manager import (
    LLMManager,
    ProviderModelResolver,
    ProviderRegistration,
    ProviderRegistry,
    ProviderState,
    ResolvedTarget,
)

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
    "LLMManager",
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
    "ProviderModelResolver",
    "ProviderRateLimitError",
    "ProviderRegistration",
    "ProviderRegistry",
    "ProviderState",
    "ProviderTimeoutError",
    "ResolvedTarget",
    "StreamEvent",
    "StreamEventType",
    "StructuredOutputFormat",
    "StructuredOutputResponse",
    "StructuredOutputSpec",
    "TokenUsage",
    "UnsupportedCapabilityError",
    "build_llm_manager",
    "get_llm_manager",
]
