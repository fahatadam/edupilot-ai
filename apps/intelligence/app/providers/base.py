from typing import Protocol, runtime_checkable

from app.llm.contracts import TokenUsage
from app.schemas.agent import HistoryMessage
from app.schemas.responses import AgentResponse


class ModelProvider(Protocol):
    """Vendor-independent model generation contract."""

    async def generate(
        self, *, instructions: str, message: str, history: list[HistoryMessage]
    ) -> AgentResponse: ...


@runtime_checkable
class UsageReportingModelProvider(Protocol):
    """Optional legacy-provider extension that returns normalized token usage."""

    async def generate_with_usage(
        self, *, instructions: str, message: str, history: list[HistoryMessage]
    ) -> tuple[AgentResponse, TokenUsage | None]: ...
