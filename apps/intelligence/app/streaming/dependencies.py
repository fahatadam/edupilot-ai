"""FastAPI dependency injection helpers for StreamingManager and SseEventSerializer."""

from __future__ import annotations

from fastapi import Request

from app.streaming.manager import StreamingManager
from app.streaming.serializer import SseEventSerializer


def build_streaming_manager() -> StreamingManager:
    """Construct a stateless StreamingManager instance."""
    return StreamingManager()


def build_sse_serializer() -> SseEventSerializer:
    """Construct a stateless SseEventSerializer instance."""
    return SseEventSerializer()


def get_streaming_manager(request: Request) -> StreamingManager:
    """FastAPI dependency returning the lifespan-managed StreamingManager."""
    manager = getattr(request.app.state, "streaming_manager", None)
    if isinstance(manager, StreamingManager):
        return manager
    created = build_streaming_manager()
    request.app.state.streaming_manager = created
    return created


def get_sse_serializer(request: Request) -> SseEventSerializer:
    """FastAPI dependency returning the lifespan-managed SseEventSerializer."""
    serializer = getattr(request.app.state, "sse_serializer", None)
    if isinstance(serializer, SseEventSerializer):
        return serializer
    created = build_sse_serializer()
    request.app.state.sse_serializer = created
    return created
