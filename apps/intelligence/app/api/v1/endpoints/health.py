from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import verify_backend
from app.schemas.responses import HealthResponse, ReadinessResponse
from app.services.health_service import check_liveness, check_readiness

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    """Unauthenticated liveness probe (does not imply provider readiness)."""
    return check_liveness()


@router.get("/ready", response_model=ReadinessResponse, dependencies=[Depends(verify_backend)])
def ready(settings: Annotated[Settings, Depends(get_settings)]) -> ReadinessResponse:
    """Authenticated readiness probe exposing auth/provider status without secrets."""
    return check_readiness(settings)
