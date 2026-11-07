from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class HistoryMessage(StrictModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=12000)


class StudentContext(StrictModel):
    studyLevel: int | None = Field(default=None, ge=100, le=900)
    careerGoal: str | None = Field(default=None, max_length=1000)


class AgentRequest(StrictModel):
    studentId: UUID
    agent: Literal["edututor", "mentor"]
    message: str = Field(min_length=1, max_length=8000)
    history: list[HistoryMessage] = Field(default_factory=list, max_length=20)
    context: StudentContext = Field(default_factory=StudentContext)


class AgentResponse(StrictModel):
    content: str = Field(min_length=1, max_length=12000)
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)
