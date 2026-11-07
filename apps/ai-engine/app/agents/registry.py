from dataclasses import dataclass

from app.agents.edututor.agent import INSTRUCTIONS as TUTOR
from app.agents.mentor.agent import INSTRUCTIONS as MENTOR


@dataclass(frozen=True)
class AgentDefinition:
    identifier: str
    instructions: str


AGENTS: dict[str, AgentDefinition] = {
    "edututor": AgentDefinition("edututor", TUTOR),
    "mentor": AgentDefinition("mentor", MENTOR),
}
