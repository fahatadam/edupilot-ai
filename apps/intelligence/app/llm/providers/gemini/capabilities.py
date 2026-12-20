"""Verified capability declarations and model metadata for Google Gemini."""

from app.llm.capabilities import CapabilitySupport, ProviderCapabilities, ProviderCapability
from app.llm.contracts import ModelMetadata, ModelStatus

GEMINI_PROVIDER_ID = "gemini"

# Provider-level capabilities supported by google-genai 3.12.x (individual models may differ).
GEMINI_PROVIDER_CAPABILITIES = ProviderCapabilities(
    features={
        ProviderCapability.TEXT_GENERATION: CapabilitySupport.SUPPORTED,
        ProviderCapability.STREAMING: CapabilitySupport.SUPPORTED,
        ProviderCapability.STRUCTURED_OUTPUT: CapabilitySupport.SUPPORTED,
        ProviderCapability.JSON_MODE: CapabilitySupport.SUPPORTED,
        ProviderCapability.TOOL_CALLING: CapabilitySupport.SUPPORTED,
        ProviderCapability.SYSTEM_INSTRUCTIONS: CapabilitySupport.SUPPORTED,
        ProviderCapability.CONVERSATION_HISTORY: CapabilitySupport.SUPPORTED,
        ProviderCapability.GENERATION_PARAMETERS: CapabilitySupport.SUPPORTED,
        ProviderCapability.USAGE_METADATA: CapabilitySupport.SUPPORTED,
        ProviderCapability.MULTIMODAL_INPUT: CapabilitySupport.SUPPORTED,
    }
)

# Conservative defaults for unverified/custom model IDs supplied via GEMINI_MODEL.
_UNKNOWN_MODEL_CAPABILITIES = ProviderCapabilities(
    features={
        ProviderCapability.TEXT_GENERATION: CapabilitySupport.SUPPORTED,
        ProviderCapability.STREAMING: CapabilitySupport.UNKNOWN,
        ProviderCapability.STRUCTURED_OUTPUT: CapabilitySupport.UNKNOWN,
        ProviderCapability.JSON_MODE: CapabilitySupport.UNKNOWN,
        ProviderCapability.TOOL_CALLING: CapabilitySupport.UNKNOWN,
        ProviderCapability.SYSTEM_INSTRUCTIONS: CapabilitySupport.UNKNOWN,
        ProviderCapability.CONVERSATION_HISTORY: CapabilitySupport.UNKNOWN,
        ProviderCapability.GENERATION_PARAMETERS: CapabilitySupport.UNKNOWN,
        ProviderCapability.USAGE_METADATA: CapabilitySupport.UNKNOWN,
        ProviderCapability.MULTIMODAL_INPUT: CapabilitySupport.UNKNOWN,
    }
)

_VERIFIED_MODELS: dict[str, ModelMetadata] = {
    "gemini-3.5-flash-lite": ModelMetadata(
        model_id="gemini-3.5-flash-lite",
        provider_id=GEMINI_PROVIDER_ID,
        display_name="Gemini 3.5 Flash Lite",
        description="Low-latency, cost-efficient model recommended by Google for new developer accounts.",
        context_window_tokens=1_048_576,
        max_output_tokens=65_536,
        capabilities=GEMINI_PROVIDER_CAPABILITIES,
        status=ModelStatus.AVAILABLE,
        metadata={"source": "verified_gemini_models_api"},
    ),
    "gemini-3.5-flash": ModelMetadata(
        model_id="gemini-3.5-flash",
        provider_id=GEMINI_PROVIDER_ID,
        display_name="Gemini 3.5 Flash",
        description="Fast general-purpose multimodal model for academic Q&A and tutoring.",
        context_window_tokens=1_048_576,
        max_output_tokens=65_536,
        capabilities=GEMINI_PROVIDER_CAPABILITIES,
        status=ModelStatus.AVAILABLE,
        metadata={"source": "verified_gemini_models_api"},
    ),
    "gemini-2.5-flash": ModelMetadata(
        model_id="gemini-2.5-flash",
        provider_id=GEMINI_PROVIDER_ID,
        display_name="Gemini 2.5 Flash",
        description="Fast, cost-efficient model suited for academic Q&A, tutoring, and multimodal tasks.",
        context_window_tokens=1_048_576,
        max_output_tokens=65_536,
        capabilities=GEMINI_PROVIDER_CAPABILITIES,
        status=ModelStatus.AVAILABLE,
        metadata={"thinking_supported": True, "source": "official_gemini_docs"},
    ),
    "gemini-2.5-pro": ModelMetadata(
        model_id="gemini-2.5-pro",
        provider_id=GEMINI_PROVIDER_ID,
        display_name="Gemini 2.5 Pro",
        description="Extended reasoning model suited for complex STEM, coding, and multi-document analysis.",
        context_window_tokens=1_048_576,
        max_output_tokens=65_536,
        capabilities=GEMINI_PROVIDER_CAPABILITIES,
        status=ModelStatus.AVAILABLE,
        metadata={"thinking_supported": True, "source": "official_gemini_docs"},
    ),
}


def get_gemini_model_metadata(model_id: str) -> ModelMetadata:
    """Return verified metadata for known models, or honestly mark unknown models."""
    known = _VERIFIED_MODELS.get(model_id)
    if known is not None:
        return known
    return ModelMetadata(
        model_id=model_id,
        provider_id=GEMINI_PROVIDER_ID,
        display_name=model_id,
        description="Custom or unverified Gemini model configured via environment.",
        context_window_tokens=None,
        max_output_tokens=None,
        capabilities=_UNKNOWN_MODEL_CAPABILITIES,
        status=ModelStatus.UNKNOWN,
        metadata={"verified": False},
    )
