"""Deterministic provider/model resolution and capability validation.

Contains zero vendor SDK imports and zero concrete provider imports.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.llm.capabilities import CapabilitySupport, ProviderCapability
from app.llm.contracts import (
    GenerationRequest,
    ModelMetadata,
    ModelStatus,
    StructuredOutputFormat,
    StructuredOutputSpec,
)
from app.llm.exceptions import (
    InvalidGenerationRequestError,
    InvalidModelConfigurationError,
    UnsupportedCapabilityError,
)
from app.llm.interfaces import LLMProvider
from app.llm.manager.lifecycle import validate_provider_id
from app.llm.manager.registry import ProviderRegistry


@dataclass(frozen=True)
class ResolvedTarget:
    """Resolved, validated execution target for an LLM Manager operation."""

    provider_id: str
    provider: LLMProvider
    model_id: str
    model_metadata: ModelMetadata


class ProviderModelResolver:
    """Resolves provider/model targets and enforces declared capability constraints."""

    def __init__(
        self,
        *,
        registry: ProviderRegistry,
        default_provider: str | None = None,
        default_model: str | None = None,
    ) -> None:
        self._registry = registry
        self._default_provider = (
            validate_provider_id(default_provider)
            if default_provider is not None and default_provider.strip()
            else None
        )
        cleaned_model = default_model.strip() if default_model is not None else ""
        self._default_model: str | None = cleaned_model or None

    @property
    def default_provider(self) -> str | None:
        return self._default_provider

    @property
    def default_model(self) -> str | None:
        return self._default_model

    def resolve_provider_id(
        self,
        provider_id: str | None = None,
        *,
        request_provider: str | None = None,
    ) -> str:
        """Resolve provider ID: explicit call arg -> request.provider -> manager default -> error."""
        if provider_id is not None:
            return validate_provider_id(provider_id)
        if request_provider is not None:
            return validate_provider_id(request_provider)
        if self._default_provider is not None:
            return self._default_provider
        raise InvalidModelConfigurationError(
            "No LLM provider was specified and no default provider is configured."
        )

    def resolve(
        self,
        *,
        provider_id: str | None = None,
        request_provider: str | None = None,
        request_model: str | None = None,
    ) -> ResolvedTarget:
        """Resolve and validate the target provider, model ID, and model metadata.

        Precedence:
          Provider: explicit provider_id -> request.provider -> manager default_provider -> error.
          Model:    explicit request_model -> provider registration default_model
                    -> manager default_model (when targeting default provider)
                    -> adapter default model metadata -> error.
        """
        resolved_provider_id = self.resolve_provider_id(
            provider_id,
            request_provider=request_provider,
        )
        registration = self._registry.get_registration(resolved_provider_id)
        adapter = self._registry.get_ready_provider(resolved_provider_id)

        candidate_model: str | None = None
        if request_model is not None and request_model.strip():
            candidate_model = request_model.strip()
        elif registration.default_model is not None:
            candidate_model = registration.default_model
        elif self._default_model is not None and (
            self._default_provider is None or resolved_provider_id == self._default_provider
        ):
            candidate_model = self._default_model

        if (
            candidate_model is not None
            and registration.allowed_models is not None
            and candidate_model not in registration.allowed_models
        ):
            raise InvalidGenerationRequestError(
                f"Model '{candidate_model}' is not permitted for provider '{resolved_provider_id}'.",
                provider_id=resolved_provider_id,
            )

        metadata = adapter.get_model_metadata(candidate_model)
        final_model_id = (candidate_model or metadata.model_id).strip()
        if not final_model_id:
            raise InvalidModelConfigurationError(
                f"No model identifier could be resolved for provider '{resolved_provider_id}'.",
                provider_id=resolved_provider_id,
            )

        if (
            registration.allowed_models is not None
            and final_model_id not in registration.allowed_models
        ):
            raise InvalidGenerationRequestError(
                f"Model '{final_model_id}' is not permitted for provider '{resolved_provider_id}'.",
                provider_id=resolved_provider_id,
            )

        if metadata.provider_id != resolved_provider_id:
            raise InvalidGenerationRequestError(
                f"Model '{final_model_id}' belongs to provider '{metadata.provider_id}', "
                f"not '{resolved_provider_id}'.",
                provider_id=resolved_provider_id,
            )

        if metadata.status is ModelStatus.UNAVAILABLE:
            raise InvalidGenerationRequestError(
                f"Model '{final_model_id}' is marked unavailable for provider '{resolved_provider_id}'.",
                provider_id=resolved_provider_id,
            )

        return ResolvedTarget(
            provider_id=resolved_provider_id,
            provider=adapter,
            model_id=final_model_id,
            model_metadata=metadata,
        )

    def _require_core_capability(
        self,
        target: ResolvedTarget,
        capability: ProviderCapability,
        operation_label: str,
    ) -> None:
        if not target.provider.capabilities.supports(capability):
            raise UnsupportedCapabilityError(
                f"Provider '{target.provider_id}' does not support {operation_label} "
                f"('{capability}').",
                provider_id=target.provider_id,
            )
        if (
            target.model_metadata.capabilities.support_for(capability)
            is CapabilitySupport.UNSUPPORTED
        ):
            raise UnsupportedCapabilityError(
                f"Model '{target.model_id}' on provider '{target.provider_id}' "
                f"does not support {operation_label} ('{capability}').",
                provider_id=target.provider_id,
            )

    def _reject_if_explicitly_unsupported(
        self,
        target: ResolvedTarget,
        capability: ProviderCapability,
        feature_label: str,
    ) -> None:
        provider_state = target.provider.capabilities.support_for(capability)
        model_state = target.model_metadata.capabilities.support_for(capability)
        if (
            provider_state is CapabilitySupport.UNSUPPORTED
            or model_state is CapabilitySupport.UNSUPPORTED
        ):
            raise UnsupportedCapabilityError(
                f"{feature_label} is not supported by '{target.provider_id}/{target.model_id}'.",
                provider_id=target.provider_id,
            )

    def _validate_request_features(
        self,
        target: ResolvedTarget,
        request: GenerationRequest,
    ) -> None:
        if request.system_instruction is not None:
            self._reject_if_explicitly_unsupported(
                target,
                ProviderCapability.SYSTEM_INSTRUCTIONS,
                "System instructions",
            )
        if len(request.history) > 0:
            self._reject_if_explicitly_unsupported(
                target,
                ProviderCapability.CONVERSATION_HISTORY,
                "Conversation history",
            )
        if request.config.has_custom_parameters():
            self._reject_if_explicitly_unsupported(
                target,
                ProviderCapability.GENERATION_PARAMETERS,
                "Custom generation parameters",
            )
        if request.tools or request.tool_choice is not None:
            self._require_core_capability(
                target,
                ProviderCapability.TOOL_CALLING,
                "tool calling",
            )

        requested_max = request.config.max_output_tokens
        model_max = target.model_metadata.max_output_tokens
        if requested_max is not None and model_max is not None and requested_max > model_max:
            raise InvalidGenerationRequestError(
                f"Requested max_output_tokens ({requested_max}) exceeds model limit "
                f"({model_max}) for '{target.model_id}'.",
                provider_id=target.provider_id,
            )

    def validate_for_generate(
        self,
        target: ResolvedTarget,
        request: GenerationRequest,
    ) -> None:
        """Validate capabilities and parameters for standard text generation."""
        self._require_core_capability(target, ProviderCapability.TEXT_GENERATION, "text generation")
        self._validate_request_features(target, request)

    def validate_for_stream(
        self,
        target: ResolvedTarget,
        request: GenerationRequest,
    ) -> None:
        """Validate capabilities and parameters for streaming text generation."""
        self._require_core_capability(target, ProviderCapability.STREAMING, "streaming generation")
        self._validate_request_features(target, request)

    def validate_for_structured(
        self,
        target: ResolvedTarget,
        request: GenerationRequest,
        output_spec: StructuredOutputSpec,
    ) -> None:
        """Validate capabilities and schema spec for structured output generation."""
        if output_spec.output_format is StructuredOutputFormat.JSON_SCHEMA:
            self._require_core_capability(
                target,
                ProviderCapability.STRUCTURED_OUTPUT,
                "schema-constrained structured output",
            )
            if not output_spec.json_schema:
                raise InvalidGenerationRequestError(
                    "StructuredOutputSpec.json_schema is required when output_format is 'json_schema'.",
                    provider_id=target.provider_id,
                )
        else:
            supports_json_mode = (
                target.provider.capabilities.supports(ProviderCapability.JSON_MODE)
                and target.model_metadata.capabilities.support_for(ProviderCapability.JSON_MODE)
                is not CapabilitySupport.UNSUPPORTED
            )
            supports_structured = (
                target.provider.capabilities.supports(ProviderCapability.STRUCTURED_OUTPUT)
                and target.model_metadata.capabilities.support_for(
                    ProviderCapability.STRUCTURED_OUTPUT
                )
                is not CapabilitySupport.UNSUPPORTED
            )
            if not (supports_json_mode or supports_structured):
                raise UnsupportedCapabilityError(
                    f"Provider '{target.provider_id}' / model '{target.model_id}' "
                    "does not support JSON structured output.",
                    provider_id=target.provider_id,
                )

        self._validate_request_features(target, request)
