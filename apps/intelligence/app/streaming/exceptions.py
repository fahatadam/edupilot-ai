"""Sanitized error hierarchy for Streaming AI Response Infrastructure.

Aligned with FastAPI's `{"error": {"code", "message", "requestId"}}` envelope and
existing Task 02-07 error conventions. Never exposes secrets, API keys, or stack traces.
"""

from __future__ import annotations


class StreamingError(Exception):
    """Base exception for sanitized streaming setup, lifecycle, and serialization errors."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "STREAMING_ERROR",
        status_code: int = 500,
        request_id: str | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.request_id = request_id


class StreamingLifecycleError(StreamingError):
    """Raised when an invalid stream state transition or duplicate terminal event occurs."""

    def __init__(self, message: str, *, request_id: str | None = None) -> None:
        super().__init__(
            message,
            code="INVALID_STREAM_STATE",
            status_code=500,
            request_id=request_id,
        )


class StreamingSerializationError(StreamingError):
    """Raised when a streaming event cannot be serialized safely to SSE format."""

    def __init__(self, message: str, *, request_id: str | None = None) -> None:
        super().__init__(
            message,
            code="STREAM_SERIALIZATION_ERROR",
            status_code=500,
            request_id=request_id,
        )
