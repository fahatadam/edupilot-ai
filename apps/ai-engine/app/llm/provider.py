from typing import Protocol

from app.schemas.agents import AgentResponse, HistoryMessage


class ModelProvider(Protocol):
    async def generate(
        self, *, instructions: str, message: str, history: list[HistoryMessage]
    ) -> AgentResponse: ...
