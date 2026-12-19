from typing import Protocol

from app.schemas.agent import HistoryMessage
from app.schemas.responses import AgentResponse


class ModelProvider(Protocol):
    """Vendor-independent model generation contract."""

    async def generate(
        self, *, instructions: str, message: str, history: list[HistoryMessage]
    ) -> AgentResponse: ...
