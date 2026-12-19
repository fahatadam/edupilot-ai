from collections.abc import Callable

from app.agents.orchestrator import AgentOrchestrator
from app.providers.base import ModelProvider
from app.schemas.requests import AgentRequest
from app.schemas.responses import AgentResponse
from app.services.context_service import build_user_envelope


class IntelligenceService:
    """Coordinates context packaging and agent orchestration for an authorized request."""

    def __init__(self, provider: ModelProvider | Callable[[], ModelProvider]) -> None:
        self._provider = provider

    async def respond(self, request: AgentRequest) -> AgentResponse:
        # Resolve provider lazily so request validation (422) runs before provider checks (503).
        provider = self._provider() if callable(self._provider) else self._provider
        orchestrator = AgentOrchestrator(provider)
        envelope = build_user_envelope(request)
        return await orchestrator.execute(
            agent_id=request.agent,
            user_envelope=envelope,
            history=request.history,
        )
