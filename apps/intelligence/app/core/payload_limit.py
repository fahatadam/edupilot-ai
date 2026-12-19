from uuid import UUID, uuid4

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.constants import SECURITY_HEADERS


def resolve_request_id(candidate: str | None) -> str:
    """Preserve a valid UUID correlation header or generate a fresh request ID."""
    if candidate:
        try:
            return str(UUID(candidate))
        except ValueError:
            pass
    return str(uuid4())


def _header_value(scope: Scope, name: bytes) -> str | None:
    headers: list[tuple[bytes, bytes]] = scope.get("headers", [])
    for header_name, value in headers:
        if header_name.lower() == name:
            return value.decode("latin-1")
    return None


def _payload_too_large(request_id: str) -> JSONResponse:
    return JSONResponse(
        status_code=413,
        content={
            "error": {
                "code": "PAYLOAD_TOO_LARGE",
                "message": "Request is too large.",
                "requestId": request_id,
            }
        },
        headers={
            "X-Request-Id": request_id,
            **SECURITY_HEADERS,
        },
    )


class PayloadLimitMiddleware:
    """Bound actual streamed request bytes, including requests without Content-Length."""

    def __init__(self, app: ASGIApp, max_bytes: int = 1000000) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope.get("method") in ("GET", "HEAD"):
            await self.app(scope, receive, send)
            return
        length = _header_value(scope, b"content-length")
        if length is not None and (not length.isdigit() or int(length) > self.max_bytes):
            request_id = resolve_request_id(_header_value(scope, b"x-request-id"))
            await _payload_too_large(request_id)(scope, receive, send)
            return
        chunks: list[bytes] = []
        total = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            total += len(chunk)
            if total > self.max_bytes:
                request_id = resolve_request_id(_header_value(scope, b"x-request-id"))
                await _payload_too_large(request_id)(scope, receive, send)
                return
            chunks.append(chunk)
            if not message.get("more_body", False):
                break
        supplied = False

        async def replay() -> Message:
            nonlocal supplied
            if not supplied:
                supplied = True
                return {"type": "http.request", "body": b"".join(chunks), "more_body": False}
            return await receive()

        await self.app(scope, replay, send)
