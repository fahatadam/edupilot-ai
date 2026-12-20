"""Centralized PromptManager coordinating retrieval, validation, rendering, and LLMManager calls.

Contains zero vendor SDK imports. All language model execution delegates strictly
through the Task 04 centralized `LLMManager` using Task 05 contracts.
"""

from __future__ import annotations

from collections.abc import AsyncIterator, Mapping
from typing import Any

from pydantic import ValidationError

from app.llm.contracts import (
    ChatMessage,
    GenerationConfig,
    GenerationRequest,
    GenerationResponse,
    StreamEvent,
    StructuredOutputResponse,
    StructuredOutputSpec,
)
from app.llm.manager import LLMManager
from app.prompts.exceptions import PromptRenderError
from app.prompts.models import PromptTemplate, RenderedPrompt
from app.prompts.registry import PromptRegistry
from app.prompts.renderer import PromptRenderer
from app.prompts.templates import create_default_prompt_registry
from app.prompts.variables import resolve_and_validate_variables


class PromptManager:
    """Authoritative entry point for versioned prompt lookup, rendering, and LLM submission."""

    def __init__(
        self,
        *,
        registry: PromptRegistry | None = None,
        renderer: PromptRenderer | None = None,
    ) -> None:
        self._registry = registry if registry is not None else create_default_prompt_registry()
        self._renderer = renderer if renderer is not None else PromptRenderer()

    @property
    def registry(self) -> PromptRegistry:
        """Underlying versioned prompt registry."""
        return self._registry

    def register(
        self,
        template: PromptTemplate,
        *,
        pin_active: bool = False,
    ) -> PromptTemplate:
        """Register an immutable PromptTemplate version."""
        return self._registry.register(template, pin_active=pin_active)

    def set_active_version(self, prompt_id: str, version: str) -> PromptTemplate:
        """Pin an existing ACTIVE version as the default for `prompt_id`."""
        return self._registry.set_active_version(prompt_id, version)

    def list_prompt_ids(self) -> tuple[str, ...]:
        """Return all registered prompt identifiers."""
        return self._registry.list_prompt_ids()

    def list_versions(self, prompt_id: str) -> tuple[PromptTemplate, ...]:
        """Return all registered versions for `prompt_id` sorted by SemVer."""
        return self._registry.list_versions(prompt_id)

    def get_template(
        self,
        prompt_id: str,
        *,
        version: str | None = None,
        allow_non_active: bool = False,
    ) -> PromptTemplate:
        """Retrieve the active or explicitly requested version of `prompt_id`."""
        return self._registry.get(
            prompt_id,
            version=version,
            allow_non_active=allow_non_active,
        )

    def render(
        self,
        prompt_id: str,
        *,
        variables: Mapping[str, Any] | None = None,
        trusted_variables: Mapping[str, Any] | None = None,
        version: str | None = None,
    ) -> RenderedPrompt:
        """Validate variables and render trusted system & user templates independently."""
        template = self._registry.get(prompt_id, version=version)
        user_bindings, system_bindings = resolve_and_validate_variables(
            template.variables,
            variables=variables,
            trusted_variables=trusted_variables,
            allow_extra_variables=template.allow_extra_variables,
            prompt_id=template.prompt_id,
            version=template.version,
        )

        rendered_system = self._renderer.render_text(
            template.system_instruction,
            system_bindings,
            template_label="system_instruction",
            prompt_id=template.prompt_id,
            version=template.version,
        )
        rendered_user = self._renderer.render_text(
            template.user_template,
            user_bindings,
            template_label="user_template",
            prompt_id=template.prompt_id,
            version=template.version,
        )

        try:
            return RenderedPrompt(
                prompt_id=template.prompt_id,
                version=template.version,
                category=template.category,
                system_instruction=rendered_system,
                user_prompt=rendered_user,
                generation_config=template.generation_config,
                structured_output=template.structured_output,
                metadata={
                    "prompt_id": template.prompt_id,
                    "prompt_version": template.version,
                    "prompt_category": str(template.category),
                },
            )
        except ValidationError as error:
            raise PromptRenderError(
                f"Rendered prompt '{template.prompt_id}' failed contract bounds validation.",
                prompt_id=template.prompt_id,
                version=template.version,
            ) from error

    def build_request(
        self,
        prompt_id: str,
        *,
        variables: Mapping[str, Any] | None = None,
        trusted_variables: Mapping[str, Any] | None = None,
        version: str | None = None,
        history: tuple[ChatMessage, ...] = (),
        provider: str | None = None,
        model: str | None = None,
        config_override: GenerationConfig | None = None,
        request_id: str | None = None,
        extra_metadata: Mapping[str, str] | None = None,
    ) -> GenerationRequest:
        """Render `prompt_id` and construct a validated Task 05 GenerationRequest."""
        rendered = self.render(
            prompt_id,
            variables=variables,
            trusted_variables=trusted_variables,
            version=version,
        )
        try:
            return rendered.to_generation_request(
                history=history,
                provider=provider,
                model=model,
                config_override=config_override,
                request_id=request_id,
                extra_metadata=extra_metadata,
            )
        except ValidationError as error:
            raise PromptRenderError(
                f"Failed to construct GenerationRequest for prompt '{rendered.prompt_id}'.",
                prompt_id=rendered.prompt_id,
                version=rendered.version,
            ) from error

    async def generate(
        self,
        llm_manager: LLMManager,
        prompt_id: str,
        *,
        variables: Mapping[str, Any] | None = None,
        trusted_variables: Mapping[str, Any] | None = None,
        version: str | None = None,
        history: tuple[ChatMessage, ...] = (),
        provider_id: str | None = None,
        model: str | None = None,
        config_override: GenerationConfig | None = None,
        request_id: str | None = None,
        extra_metadata: Mapping[str, str] | None = None,
    ) -> GenerationResponse:
        """Render a prompt template and execute text generation via LLMManager."""
        request = self.build_request(
            prompt_id,
            variables=variables,
            trusted_variables=trusted_variables,
            version=version,
            history=history,
            provider=provider_id,
            model=model,
            config_override=config_override,
            request_id=request_id,
            extra_metadata=extra_metadata,
        )
        return await llm_manager.generate(request, provider_id=provider_id)

    async def generate_structured(
        self,
        llm_manager: LLMManager,
        prompt_id: str,
        *,
        variables: Mapping[str, Any] | None = None,
        trusted_variables: Mapping[str, Any] | None = None,
        version: str | None = None,
        history: tuple[ChatMessage, ...] = (),
        output_spec: StructuredOutputSpec | None = None,
        provider_id: str | None = None,
        model: str | None = None,
        config_override: GenerationConfig | None = None,
        request_id: str | None = None,
        extra_metadata: Mapping[str, str] | None = None,
    ) -> StructuredOutputResponse:
        """Render a prompt template and execute structured JSON generation via LLMManager."""
        request = self.build_request(
            prompt_id,
            variables=variables,
            trusted_variables=trusted_variables,
            version=version,
            history=history,
            provider=provider_id,
            model=model,
            config_override=config_override,
            request_id=request_id,
            extra_metadata=extra_metadata,
        )
        return await llm_manager.generate_structured(
            request,
            output_spec=output_spec,
            provider_id=provider_id,
        )

    def stream(
        self,
        llm_manager: LLMManager,
        prompt_id: str,
        *,
        variables: Mapping[str, Any] | None = None,
        trusted_variables: Mapping[str, Any] | None = None,
        version: str | None = None,
        history: tuple[ChatMessage, ...] = (),
        provider_id: str | None = None,
        model: str | None = None,
        config_override: GenerationConfig | None = None,
        request_id: str | None = None,
        extra_metadata: Mapping[str, str] | None = None,
    ) -> AsyncIterator[StreamEvent]:
        """Render a prompt template and stream events via LLMManager."""
        request = self.build_request(
            prompt_id,
            variables=variables,
            trusted_variables=trusted_variables,
            version=version,
            history=history,
            provider=provider_id,
            model=model,
            config_override=config_override,
            request_id=request_id,
            extra_metadata=extra_metadata,
        )
        return llm_manager.stream(request, provider_id=provider_id)
