from uuid import UUID

from pydantic import Field

from app.schemas.agent import AgentId, HistoryMessage, StudentContext
from app.schemas.common import StrictModel


class AgentRequest(StrictModel):
    """Authenticated internal request contract matching NestJS internalAiRequestSchema."""

    studentId: UUID
    agent: AgentId
    message: str = Field(min_length=1, max_length=8000)
    history: list[HistoryMessage] = Field(default_factory=list, max_length=20)
    context: StudentContext = Field(default_factory=StudentContext)


class AgentStreamRequest(AgentRequest):
    """Authenticated internal streaming request extending AgentRequest with conversationId."""

    conversationId: UUID | None = None
