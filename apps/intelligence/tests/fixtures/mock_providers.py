"""Lightweight mock LLM providers demonstrating provider independence in tests.

Neither mock imports any external AI SDK or performs network calls.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator

from app.llm import (
    CapabilitySupport,
    FinishReason,
    GenerationRequest,
    GenerationResponse,
    InvalidProviderResponseError,
    ModelMetadata,
    ModelStatus,
    ProviderCapabilities,
    ProviderCapability,
    StreamEvent,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputResponse,
    StructuredOutputSpec,
    StructuredValidationStatus,
    TokenUsage,
    UnsupportedCapabilityError,
    validate_parsed_against_json_schema,
)


class FullFeatureMockProvider:
    """Mock provider declaring support for text, streaming, and structured JSON output."""

    def __init__(self, default_model: str = "mock-full-v1") -> None:
        self._default_model = default_model
        self._capabilities = ProviderCapabilities(
            features={
                ProviderCapability.TEXT_GENERATION: CapabilitySupport.SUPPORTED,
                ProviderCapability.STREAMING: CapabilitySupport.SUPPORTED,
                ProviderCapability.STRUCTURED_OUTPUT: CapabilitySupport.SUPPORTED,
                ProviderCapability.JSON_MODE: CapabilitySupport.SUPPORTED,
                ProviderCapability.SYSTEM_INSTRUCTIONS: CapabilitySupport.SUPPORTED,
                ProviderCapability.CONVERSATION_HISTORY: CapabilitySupport.SUPPORTED,
                ProviderCapability.GENERATION_PARAMETERS: CapabilitySupport.SUPPORTED,
                ProviderCapability.USAGE_METADATA: CapabilitySupport.SUPPORTED,
                ProviderCapability.TOOL_CALLING: CapabilitySupport.UNKNOWN,
            }
        )

    @property
    def provider_id(self) -> str:
        return "mock-full"

    @property
    def capabilities(self) -> ProviderCapabilities:
        return self._capabilities

    def get_model_metadata(self, model: str | None = None) -> ModelMetadata:
        active_model = model or self._default_model
        return ModelMetadata(
            model_id=active_model,
            provider_id=self.provider_id,
            display_name="Mock Full-Feature Model",
            description="Synthetic test model with full mock capabilities.",
            context_window_tokens=128_000,
            max_output_tokens=8_192,
            capabilities=self._capabilities,
            status=ModelStatus.AVAILABLE,
            metadata={"synthetic": True},
        )

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        model = request.model or self._default_model
        return GenerationResponse(
            content=f"[full:{model}] {request.prompt}",
            provider=self.provider_id,
            model=model,
            finish_reason=FinishReason.STOP,
            usage=TokenUsage(prompt_tokens=10, completion_tokens=5, total_tokens=15),
            request_id=request.request_id,
            metadata={"history_count": len(request.history)},
        )

    async def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
        model = request.model or self._default_model
        yield StreamEvent(
            event_type=StreamEventType.STARTED,
            provider=self.provider_id,
            model=model,
        )
        for chunk in ("Part 1 ", "Part 2"):
            yield StreamEvent(
                event_type=StreamEventType.TEXT_DELTA,
                provider=self.provider_id,
                model=model,
                delta=chunk,
            )
        yield StreamEvent(
            event_type=StreamEventType.COMPLETED,
            provider=self.provider_id,
            model=model,
            finish_reason=FinishReason.STOP,
            usage=TokenUsage(prompt_tokens=10, completion_tokens=4, total_tokens=14),
        )

    async def generate_structured(
        self, request: GenerationRequest, output_spec: StructuredOutputSpec
    ) -> StructuredOutputResponse:
        model = request.model or self._default_model
        payload = {"summary": request.prompt, "schema": output_spec.schema_name}
        status = StructuredValidationStatus.PARSED_UNVALIDATED
        if (
            output_spec.output_format is StructuredOutputFormat.JSON_SCHEMA
            and output_spec.json_schema is not None
        ):
            try:
                validate_parsed_against_json_schema(payload, output_spec.json_schema)
            except ValueError as error:
                raise InvalidProviderResponseError(
                    "Mock structured output failed JSON Schema check.",
                    provider_id=self.provider_id,
                ) from error
            status = StructuredValidationStatus.VALIDATED
        return StructuredOutputResponse(
            raw_text=json.dumps(payload),
            parsed=payload,
            provider=self.provider_id,
            model=model,
            output_format=output_spec.output_format,
            finish_reason=FinishReason.STOP,
            usage=TokenUsage(prompt_tokens=12, completion_tokens=8, total_tokens=20),
            validation_status=status,
            schema_name=output_spec.schema_name,
            request_id=request.request_id,
        )


class TextOnlyMockProvider:
    """Minimal mock provider explicitly declaring streaming & structured output UNSUPPORTED."""

    def __init__(self, default_model: str = "mock-text-v1") -> None:
        self._default_model = default_model
        self._capabilities = ProviderCapabilities(
            features={
                ProviderCapability.TEXT_GENERATION: CapabilitySupport.SUPPORTED,
                ProviderCapability.STREAMING: CapabilitySupport.UNSUPPORTED,
                ProviderCapability.STRUCTURED_OUTPUT: CapabilitySupport.UNSUPPORTED,
                ProviderCapability.JSON_MODE: CapabilitySupport.UNSUPPORTED,
                ProviderCapability.SYSTEM_INSTRUCTIONS: CapabilitySupport.SUPPORTED,
                ProviderCapability.CONVERSATION_HISTORY: CapabilitySupport.SUPPORTED,
            }
        )

    @property
    def provider_id(self) -> str:
        return "mock-text"

    @property
    def capabilities(self) -> ProviderCapabilities:
        return self._capabilities

    def get_model_metadata(self, model: str | None = None) -> ModelMetadata:
        return ModelMetadata(
            model_id=model or self._default_model,
            provider_id=self.provider_id,
            display_name="Mock Text-Only Model",
            capabilities=self._capabilities,
            status=ModelStatus.EXPERIMENTAL,
        )

    async def generate(self, request: GenerationRequest) -> GenerationResponse:
        model = request.model or self._default_model
        return GenerationResponse(
            content=f"[text-only] {request.prompt}",
            provider=self.provider_id,
            model=model,
            finish_reason=FinishReason.STOP,
            request_id=request.request_id,
        )

    async def stream(self, request: GenerationRequest) -> AsyncIterator[StreamEvent]:
        raise UnsupportedCapabilityError(
            "Streaming is not supported by mock-text.",
            provider_id=self.provider_id,
        )
        yield  # pragma: no cover - marks function as an AsyncIterator

    async def generate_structured(
        self, request: GenerationRequest, output_spec: StructuredOutputSpec
    ) -> StructuredOutputResponse:
        if output_spec.output_format in (
            StructuredOutputFormat.JSON_OBJECT,
            StructuredOutputFormat.JSON_SCHEMA,
        ):
            raise UnsupportedCapabilityError(
                "Structured output is not supported by mock-text.",
                provider_id=self.provider_id,
            )
        raise UnsupportedCapabilityError("Unsupported format.", provider_id=self.provider_id)
