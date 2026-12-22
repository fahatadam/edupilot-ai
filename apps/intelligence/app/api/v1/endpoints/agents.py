from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.api.dependencies import get_intelligence_service
from app.core.security import verify_backend
from app.observability import bind_usage_context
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
    payload: AgentRequest,
    http_request: Request,
    service: Annotated[IntelligenceService, Depends(get_intelligence_service)],
) -> AgentResponse:
    """Authenticated internal endpoint invoked solely by the NestJS backend."""
    raw_request_id = getattr(http_request.state, "request_id", None)
    request_id = raw_request_id if isinstance(raw_request_id, str) else None
    with bind_usage_context(
        request_id=request_id,
        feature=payload.agent,
        module="intelligence",
    ):
        return await service.respond(payload)
