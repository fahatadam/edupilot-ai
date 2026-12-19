from dataclasses import dataclass


@dataclass(frozen=True)
class AgentDefinition:
    """Immutable definition registered for an allowlisted EduPilot AI agent."""

    identifier: str
    instructions: str
