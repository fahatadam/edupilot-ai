from typing import Literal

from pydantic import Field

from app.schemas.common import StrictModel


class AgentResponse(StrictModel):
    """Validated generation response matching NestJS internalAiResponseSchema."""

    content: str = Field(min_length=1, max_length=12000)
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)


class HealthResponse(StrictModel):
    """Process liveness response (intentionally excludes configuration details)."""

    status: Literal["ok"]
    service: str = Field(min_length=1)


class ReadinessResponse(StrictModel):
    """Authenticated readiness summary separating liveness from provider configuration."""

    status: Literal["ready", "not_ready"]
    service: str = Field(min_length=1)
    internal_auth_configured: bool
    provider_configured: bool
    provider: str = Field(min_length=1)
