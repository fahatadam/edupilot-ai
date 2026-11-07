import time
from collections.abc import Awaitable, Callable
from uuid import UUID, uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.responses import Response

from app.api.routes import router
from app.core.config import get_settings
from app.core.errors import ProviderNotConfigured, ProviderUnavailable
from app.core.logging import configure_logging
from app.core.payload_limit import PayloadLimitMiddleware

settings = get_settings()
logger = configure_logging(settings.log_level)
app = FastAPI(
    title="EduPilot AI internal engine",
    version="0.1.0",
    docs_url="/docs" if settings.app_env != "production" else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.app_env != "production" else None,
)
app.include_router(router)


def failure(request: Request, status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={
            "error": {
                "code": code,
                "message": message,
                "requestId": getattr(request.state, "request_id", "unavailable"),
            }
        },
    )


@app.middleware("http")
async def correlation(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    candidate = request.headers.get("x-request-id", "")
    try:
        request_id = str(UUID(candidate))
    except ValueError:
        request_id = str(uuid4())
    request.state.request_id = request_id
    started = time.monotonic()
    length = request.headers.get("content-length")
    response: Response
    if length and (not length.isdigit() or int(length) > 1000000):
        response = failure(request, 413, "PAYLOAD_TOO_LARGE", "Request is too large.")
    else:
        try:
            response = await call_next(request)
        except Exception:  # noqa: BLE001 - boundary errors must not reveal private prompts.
            logger.error("unhandled_error")
            response = failure(request, 500, "INTERNAL_ERROR", "An unexpected error occurred.")
    response.headers["X-Request-Id"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    logger.info(
        "http_request",
        extra={
            "request_id": request_id,
            "method": request.method,
            "status": response.status_code,
            "duration_ms": round((time.monotonic() - started) * 1000),
        },
    )
    return response


@app.exception_handler(HTTPException)
async def http_error(request: Request, error: HTTPException) -> JSONResponse:
    return failure(
        request,
        error.status_code,
        {401: "UNAUTHORIZED", 403: "FORBIDDEN", 503: "SERVICE_UNAVAILABLE"}.get(
            error.status_code, "REQUEST_FAILED"
        ),
        str(error.detail),
    )


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, error: RequestValidationError) -> JSONResponse:
    return failure(request, 422, "INVALID_INPUT", "Check your request fields.")


@app.exception_handler(ProviderNotConfigured)
async def not_configured(request: Request, error: ProviderNotConfigured) -> JSONResponse:
    return failure(request, 503, "PROVIDER_NOT_CONFIGURED", "A model provider is not configured.")


@app.exception_handler(ProviderUnavailable)
async def unavailable(request: Request, error: ProviderUnavailable) -> JSONResponse:
    return failure(
        request, 502, "PROVIDER_UNAVAILABLE", "Model generation is temporarily unavailable."
    )


@app.exception_handler(Exception)
async def unexpected(request: Request, error: Exception) -> JSONResponse:
    logger.error("unhandled_error")
    return failure(request, 500, "INTERNAL_ERROR", "An unexpected error occurred.")


app.add_middleware(PayloadLimitMiddleware, max_bytes=1000000)
