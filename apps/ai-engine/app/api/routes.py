from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.auth import verify_backend
from app.core.config import Settings, get_settings
from app.llm.factory import build_provider
from app.schemas.agents import AgentRequest, AgentResponse
from app.services.agent_service import AgentService

router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "edupilot-ai-engine"}


@router.post(
    "/v1/agents/respond", response_model=AgentResponse, dependencies=[Depends(verify_backend)]
)
async def respond(
    request: AgentRequest, settings: Annotated[Settings, Depends(get_settings)]
) -> AgentResponse:
    service = AgentService(build_provider(settings))
    return await service.respond(request)
