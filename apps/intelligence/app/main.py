import time
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.responses import Response

from app.api.router import router
from app.core.config import get_settings
from app.core.constants import SERVICE_TITLE, SERVICE_VERSION
from app.core.exceptions import ProviderNotConfigured, ProviderUnavailable
from app.core.lifecycle import lifespan
from app.core.logging import configure_logging
from app.core.payload_limit import PayloadLimitMiddleware, resolve_request_id

settings = get_settings()
logger = configure_logging(settings.log_level)


def create_app() -> FastAPI:
    """Create and configure the EduPilot AI Intelligence FastAPI application."""
    application = FastAPI(
        title=SERVICE_TITLE,
        version=SERVICE_VERSION,
        docs_url="/docs" if settings.app_env != "production" else None,
        redoc_url=None,
        openapi_url="/openapi.json" if settings.app_env != "production" else None,
        lifespan=lifespan,
    )
    application.include_router(router)
    _register_middleware(application)
    _register_exception_handlers(application)
    return application


def _failure(request: Request, status: int, code: str, message: str) -> JSONResponse:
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


def _register_middleware(application: FastAPI) -> None:
    @application.middleware("http")
    async def correlation(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        request_id = resolve_request_id(request.headers.get("x-request-id"))
        request.state.request_id = request_id
        started = time.monotonic()
        response: Response
        try:
            response = await call_next(request)
        except Exception:  # noqa: BLE001 - boundary errors must not reveal private prompts.
            logger.error("unhandled_error")
            response = _failure(request, 500, "INTERNAL_ERROR", "An unexpected error occurred.")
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

    application.add_middleware(PayloadLimitMiddleware, max_bytes=settings.max_request_bytes)


def _register_exception_handlers(application: FastAPI) -> None:
    @application.exception_handler(HTTPException)
    async def http_error(request: Request, error: HTTPException) -> JSONResponse:
        return _failure(
            request,
            error.status_code,
            {401: "UNAUTHORIZED", 403: "FORBIDDEN", 503: "SERVICE_UNAVAILABLE"}.get(
                error.status_code, "REQUEST_FAILED"
            ),
            str(error.detail),
        )

    @application.exception_handler(RequestValidationError)
    async def invalid_input(request: Request, error: RequestValidationError) -> JSONResponse:
        return _failure(request, 422, "INVALID_INPUT", "Check your request fields.")

    @application.exception_handler(ProviderNotConfigured)
    async def not_configured(request: Request, error: ProviderNotConfigured) -> JSONResponse:
        return _failure(
            request, 503, "PROVIDER_NOT_CONFIGURED", "A model provider is not configured."
        )

    @application.exception_handler(ProviderUnavailable)
    async def unavailable(request: Request, error: ProviderUnavailable) -> JSONResponse:
        return _failure(
            request, 502, "PROVIDER_UNAVAILABLE", "Model generation is temporarily unavailable."
        )

    @application.exception_handler(Exception)
    async def unexpected(request: Request, error: Exception) -> JSONResponse:
        logger.error("unhandled_error")
        return _failure(request, 500, "INTERNAL_ERROR", "An unexpected error occurred.")


app = create_app()
