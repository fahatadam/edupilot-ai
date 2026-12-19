from typing import Literal

from pydantic import Field

from app.schemas.common import StrictModel

AgentId = Literal["edututor", "mentor"]


class HistoryMessage(StrictModel):
    """Single bounded conversation turn supplied by NestJS (system role forbidden)."""

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=12000)


class StudentContext(StrictModel):
    """Minimal, NestJS-authorized student context placed inside an untrusted user envelope."""

    studyLevel: int | None = Field(default=None, ge=100, le=900)
    careerGoal: str | None = Field(default=None, max_length=1000)
