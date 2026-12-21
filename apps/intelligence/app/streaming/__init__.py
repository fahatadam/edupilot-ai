"""Streaming AI Response Infrastructure for EduPilot AI (Phase 2 – Task 08).

Contains zero vendor SDK imports. Coordinates normalized streaming events,
lifecycle state guards, SSE serialization, and cancellation cleanup on top of
`PromptManager` (Task 06), `ConversationManager` (Task 07), and `LLMManager` (Task 04).
"""

from app.streaming.dependencies import (
    build_sse_serializer,
    build_streaming_manager,
    get_sse_serializer,
    get_streaming_manager,
)
from app.streaming.events import (
    TERMINAL_STREAM_EVENTS,
    StreamingEvent,
    StreamingEventType,
)
from app.streaming.exceptions import (
    StreamingError,
    StreamingLifecycleError,
    StreamingSerializationError,
)
from app.streaming.lifecycle import StreamLifecycleController, StreamState
from app.streaming.manager import DisconnectChecker, StreamingManager
from app.streaming.serializer import (
    SSE_CONTENT_TYPE,
    SSE_RESPONSE_HEADERS,
    SseEventSerializer,
)

__all__ = [
    "SSE_CONTENT_TYPE",
    "SSE_RESPONSE_HEADERS",
    "TERMINAL_STREAM_EVENTS",
    "DisconnectChecker",
    "SseEventSerializer",
    "StreamLifecycleController",
    "StreamState",
    "StreamingError",
    "StreamingEvent",
    "StreamingEventType",
    "StreamingLifecycleError",
    "StreamingManager",
    "StreamingSerializationError",
    "build_sse_serializer",
    "build_streaming_manager",
    "get_sse_serializer",
    "get_streaming_manager",
]
