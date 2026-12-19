from app.core.config import Settings
from app.core.constants import SERVICE_NAME
from app.providers.factory import is_provider_configured
from app.schemas.responses import HealthResponse, ReadinessResponse


def check_liveness() -> HealthResponse:
    """Report process liveness only without exposing configuration or calling providers."""
    return HealthResponse(status="ok", service=SERVICE_NAME)


def check_readiness(settings: Settings) -> ReadinessResponse:
    """Report internal auth and provider configuration readiness separately from liveness."""
    secret = settings.ai_engine_shared_secret
    auth_configured = bool(secret is not None and secret.get_secret_value().strip())
    provider_configured = is_provider_configured(settings)
    ready = auth_configured and provider_configured
    return ReadinessResponse(
        status="ready" if ready else "not_ready",
        service=SERVICE_NAME,
        internal_auth_configured=auth_configured,
        provider_configured=provider_configured,
        provider=settings.model_provider,
    )
