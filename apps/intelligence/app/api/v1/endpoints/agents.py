from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.dependencies import get_intelligence_service
from app.core.security import verify_backend
from app.schemas.requests import AgentRequest
from app.schemas.responses import AgentResponse
from app.services.intelligence_service import IntelligenceService

router = APIRouter()


@router.post(
    "/agents/respond",
    response_model=AgentResponse,
    dependencies=[Depends(verify_backend)],
)
async def respond(
    request: AgentRequest,
    service: Annotated[IntelligenceService, Depends(get_intelligence_service)],
) -> AgentResponse:
    """Authenticated internal endpoint invoked solely by the NestJS backend."""
    return await service.respond(request)
