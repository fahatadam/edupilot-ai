"""Machine-readable provider and model capability declarations."""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field


class ProviderCapability(StrEnum):
    """Standardized capabilities an LLM provider or model may support."""

    TEXT_GENERATION = "text_generation"
    STREAMING = "streaming"
    STRUCTURED_OUTPUT = "structured_output"
    JSON_MODE = "json_mode"
    TOOL_CALLING = "tool_calling"
    SYSTEM_INSTRUCTIONS = "system_instructions"
    CONVERSATION_HISTORY = "conversation_history"
    GENERATION_PARAMETERS = "generation_parameters"
    USAGE_METADATA = "usage_metadata"
    MULTIMODAL_INPUT = "multimodal_input"


class CapabilitySupport(StrEnum):
    """Explicit tri-state declaration so unknown features are never assumed supported."""

    SUPPORTED = "supported"
    UNSUPPORTED = "unsupported"
    UNKNOWN = "unknown"


class ProviderCapabilities(BaseModel):
    """Explicit capability map declared at provider or model level.

    Any omitted capability defaults to UNKNOWN rather than assuming support.
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    features: dict[ProviderCapability, CapabilitySupport] = Field(default_factory=dict)

    def support_for(self, capability: ProviderCapability) -> CapabilitySupport:
        """Return explicit support state for a capability (UNKNOWN if undeclared)."""
        return self.features.get(capability, CapabilitySupport.UNKNOWN)

    def supports(self, capability: ProviderCapability) -> bool:
        """Return True only when the capability is explicitly marked SUPPORTED."""
        return self.support_for(capability) is CapabilitySupport.SUPPORTED

    def supported_list(self) -> tuple[ProviderCapability, ...]:
        """Return all capabilities explicitly declared as SUPPORTED."""
        return tuple(
            cap for cap, state in self.features.items() if state is CapabilitySupport.SUPPORTED
        )
