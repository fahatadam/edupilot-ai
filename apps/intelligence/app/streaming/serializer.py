"""Standards-compliant Server-Sent Events (SSE) serializer.

Encodes validated `StreamingEvent` models as single-line JSON `data:` frames so
multiline text, Unicode, and special characters survive SSE framing intact without
breaking frame boundaries.
"""

from __future__ import annotations

from app.streaming.events import StreamingEvent
from app.streaming.exceptions import StreamingSerializationError

SSE_CONTENT_TYPE = "text/event-stream"

SSE_RESPONSE_HEADERS: dict[str, str] = {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


class SseEventSerializer:
    """Serializes normalized StreamingEvents and heartbeat comments into SSE wire frames."""

    def serialize(self, event: StreamingEvent) -> str:
        """Encode one `StreamingEvent` as an RFC/WHATWG-compliant SSE frame."""
        try:
            payload = event.model_dump_json()
        except Exception as error:
            raise StreamingSerializationError(
                "Failed to serialize streaming event payload.",
                request_id=event.request_id,
            ) from error

        # Guard against embedded CR/LF in serialized JSON or event names.
        event_name = str(event.event).replace("\r", "").replace("\n", "")
        safe_payload = payload.replace("\r", "\\r").replace("\n", "\\n")
        return f"id: {event.sequence}\nevent: {event_name}\ndata: {safe_payload}\n\n"

    def serialize_heartbeat(self, comment: str = "keepalive") -> str:
        """Encode an SSE comment frame used as a keep-alive heartbeat."""
        clean = comment.replace("\r", " ").replace("\n", " ").strip() or "keepalive"
        return f": {clean}\n\n"
