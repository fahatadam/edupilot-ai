"""Vendor-independent LLM provider Protocol interface."""

from collections.abc import AsyncIterator
from typing import Protocol, runtime_checkable

from app.llm.capabilities.definitions import ProviderCapabilities
from app.llm.contracts.generation import GenerationRequest, GenerationResponse
from app.llm.contracts.model import ModelMetadata
from app.llm.contracts.streaming import StreamEvent
from app.llm.contracts.structured_output import StructuredOutputResponse, StructuredOutputSpec


@runtime_checkable
class LLMProvider(Protocol):
    """Common architectural contract implemented by every LLM provider adapter.

    Adapters translate standardized EduPilot requests into vendor SDK calls and
    return normalized contracts without exposing SDK objects to callers.
    """

    @property
    def provider_id(self) -> str:
        """Stable lowercase provider identifier (e.g. 'gemini', 'openai')."""
        ...

    @property
    def capabilities(self) -> ProviderCapabilities:
        """Explicit machine-readable capability map declared by this provider."""
        ...

    def get_model_metadata(self, model: str | None = None) -> ModelMetadata:
        """Return normalized metadata for the active or requested model."""
        ...

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        """Execute non-streaming text generation and return a normalized response."""
        ...

    def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
        """Stream normalized lifecycle and text-delta events asynchronously.

        Implementations should respect cancellation (GeneratorExit / CancelledError)
        and emit an ERROR event or raise a ProviderError subclass on failure.
        """
        ...

    async def generate_structured(
        self, request: GenerationRequest, output_spec: StructuredOutputSpec
    ) -> StructuredOutputResponse:
        """Generate structured JSON or schema-constrained output.

        Adapters that do not support the requested format must raise
        UnsupportedCapabilityError rather than pretending support.
        """
        ...
