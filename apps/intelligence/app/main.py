import time
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.responses import Response

from app.api.router import router
from app.conversation.exceptions import ConversationError
from app.conversation.manager import ConversationManager
from app.core.config import Settings, get_settings
from app.core.constants import SECURITY_HEADERS
from app.core.exceptions import ProviderNotConfigured, ProviderUnavailable
from app.core.lifecycle import build_lifespan
from app.core.logging import configure_logging
from app.core.payload_limit import PayloadLimitMiddleware, resolve_request_id
from app.llm.exceptions import ProviderError, ProviderErrorCategory
from app.llm.manager import LLMManager
from app.prompts.exceptions import PromptError
from app.prompts.manager import PromptManager
from app.streaming.exceptions import StreamingError
from app.structured_output.exceptions import StructuredOutputError
from app.tools.exceptions import ToolError

_DEFAULT_SETTINGS = get_settings()
logger = configure_logging(_DEFAULT_SETTINGS.log_level, _DEFAULT_SETTINGS.log_format)

_PROVIDER_ERROR_CODES: dict[ProviderErrorCategory, str] = {
    ProviderErrorCategory.INVALID_CONFIGURATION: "PROVIDER_NOT_CONFIGURED",
    ProviderErrorCategory.INVALID_REQUEST: "INVALID_INPUT",
    ProviderErrorCategory.UNSUPPORTED_CAPABILITY: "UNSUPPORTED_CAPABILITY",
    ProviderErrorCategory.TIMEOUT: "PROVIDER_TIMEOUT",
    ProviderErrorCategory.RATE_LIMITED: "PROVIDER_RATE_LIMITED",
    ProviderErrorCategory.AUTHENTICATION_FAILED: "PROVIDER_UNAVAILABLE",
    ProviderErrorCategory.PROVIDER_FAILURE: "PROVIDER_UNAVAILABLE",
    ProviderErrorCategory.INVALID_RESPONSE: "PROVIDER_UNAVAILABLE",
}


def create_app(
    settings_override: Settings | None = None,
    llm_manager_override: LLMManager | None = None,
    prompt_manager_override: PromptManager | None = None,
    conversation_manager_override: ConversationManager | None = None,
) -> FastAPI:
    """Create and configure the EduPilot AI Intelligence FastAPI application.

    CORS is intentionally omitted because this service accepts internal server-to-server
    traffic from NestJS only, never direct browser requests.
    """
    active = settings_override or _DEFAULT_SETTINGS
    if settings_override is not None:
        configure_logging(active.log_level, active.log_format)
    application = FastAPI(
        title=active.app_name,
        version=active.app_version,
        debug=active.app_debug,
        docs_url="/docs" if active.expose_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if active.expose_docs else None,
        lifespan=build_lifespan(
            active,
            llm_manager_override,
            prompt_manager_override,
            conversation_manager_override,
        ),
    )
    if settings_override is not None:
        application.dependency_overrides[get_settings] = lambda: active
    application.include_router(router)
    _register_middleware(application, active)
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
        headers=SECURITY_HEADERS,
    )


def _register_middleware(application: FastAPI, active: Settings) -> None:
    @application.middleware("http")
    async def correlation_and_headers(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        request_id = resolve_request_id(request.headers.get("x-request-id"))
        request.state.request_id = request_id
        started = time.monotonic()
        response: Response
        try:
            response = await call_next(request)
        except Exception:  # noqa: BLE001 - boundary errors must not reveal private prompts or secrets.
            logger.error("unhandled_error")
            response = _failure(request, 500, "INTERNAL_ERROR", "An unexpected error occurred.")
        response.headers["X-Request-Id"] = request_id
        for header_name, header_value in SECURITY_HEADERS.items():
            response.headers[header_name] = header_value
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

    application.add_middleware(PayloadLimitMiddleware, max_bytes=active.max_request_bytes)
    if active.allowed_hosts:
        application.add_middleware(TrustedHostMiddleware, allowed_hosts=active.allowed_hosts)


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

    @application.exception_handler(ProviderError)
    async def llm_provider_error(request: Request, error: ProviderError) -> JSONResponse:
        status = error.status_code or 502
        code = _PROVIDER_ERROR_CODES.get(error.category, "PROVIDER_UNAVAILABLE")
        return _failure(request, status, code, error.message)

    @application.exception_handler(PromptError)
    async def prompt_error(request: Request, error: PromptError) -> JSONResponse:
        return _failure(request, error.status_code, error.code, error.message)

    @application.exception_handler(ConversationError)
    async def conversation_error(request: Request, error: ConversationError) -> JSONResponse:
        return _failure(request, error.status_code, error.code, error.message)

    @application.exception_handler(StreamingError)
    async def streaming_error(request: Request, error: StreamingError) -> JSONResponse:
        return _failure(request, error.status_code, error.code, error.message)

    @application.exception_handler(ToolError)
    async def tool_error(request: Request, error: ToolError) -> JSONResponse:
        return _failure(request, error.status_code, error.code, error.message)

    @application.exception_handler(StructuredOutputError)
    async def structured_output_error(
        request: Request, error: StructuredOutputError
    ) -> JSONResponse:
        return _failure(request, error.status_code, error.code, error.message)

    @application.exception_handler(Exception)
    async def unexpected(request: Request, error: Exception) -> JSONResponse:
        logger.error("unhandled_error")
        return _failure(request, 500, "INTERNAL_ERROR", "An unexpected error occurred.")


app = create_app()
