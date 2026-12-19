from app.agents.base import AgentDefinition
from app.agents.edututor.agent import INSTRUCTIONS as TUTOR
from app.agents.mentor.agent import INSTRUCTIONS as MENTOR

AGENTS: dict[str, AgentDefinition] = {
    "edututor": AgentDefinition("edututor", TUTOR),
    "mentor": AgentDefinition("mentor", MENTOR),
}
