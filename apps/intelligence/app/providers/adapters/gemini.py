"""Structural placeholder for the intended primary Gemini provider adapter.

Live Gemini SDK integration is intentionally deferred to a separate implementation task.
No external SDK dependency or API call exists in this module.
"""

from app.core.config import Settings
from app.core.exceptions import ProviderNotConfigured
from app.schemas.agent import HistoryMessage
from app.schemas.responses import AgentResponse


class GeminiProvider:
    """Placeholder implementing ModelProvider until Gemini integration is approved."""

    def __init__(self, _settings: Settings) -> None:
        raise ProviderNotConfigured("Gemini provider adapter is not yet implemented.")

    async def generate(
        self, *, instructions: str, message: str, history: list[HistoryMessage]
    ) -> AgentResponse:
        raise ProviderNotConfigured("Gemini provider adapter is not yet implemented.")
