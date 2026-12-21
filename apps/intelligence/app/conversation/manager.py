"""Centralized ConversationManager integrating PromptManager and LLMManager.

Contains zero vendor SDK imports and performs zero independent student authorization
or database access — NestJS remains the sole owner of student authentication and
conversation access control.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any

from app.conversation.budget_manager import BudgetManager
from app.conversation.context_builder import ContextBuilder
from app.conversation.models import (
    ContextStrategy,
    PreparedConversationContext,
    TokenBudgetPolicy,
)
from app.conversation.summaries import ConversationSummary
from app.conversation.token_counter import TokenCounter
from app.llm.contracts import (
    GenerationConfig,
    GenerationResponse,
    ModelMetadata,
    StructuredOutputSpec,
)
from app.llm.manager import LLMManager
from app.prompts.manager import PromptManager
from app.prompts.models import merge_generation_configs


class ConversationManager:
    """Single entry point for validating, budgeting, truncating, and preparing conversation context."""

    def __init__(
        self,
        *,
        context_builder: ContextBuilder | None = None,
        budget_policy: TokenBudgetPolicy | None = None,
        token_counter: TokenCounter | None = None,
        default_strategy: ContextStrategy = ContextStrategy.RECENT_EXCHANGE_PRIORITY,
    ) -> None:
        if context_builder is not None:
            self._builder = context_builder
        else:
            budget_mgr = BudgetManager(policy=budget_policy, token_counter=token_counter)
            self._builder = ContextBuilder(
                budget_manager=budget_mgr,
                default_strategy=default_strategy,
            )

    @property
    def context_builder(self) -> ContextBuilder:
        return self._builder

    def _resolve_model_metadata(
        self,
        *,
        llm_manager: LLMManager | None,
        model_metadata: ModelMetadata | None,
        provider_id: str | None,
        model: str | None,
    ) -> ModelMetadata | None:
        if model_metadata is not None:
            return model_metadata
        if llm_manager is not None:
            return llm_manager.get_model_metadata(model, provider_id=provider_id)
        return None

    def prepare_context(
        self,
        *,
        system_instruction: str,
        current_user_message: str,
        history: Sequence[object] = (),
        conversation_id: str | None = None,
        llm_manager: LLMManager | None = None,
        model_metadata: ModelMetadata | None = None,
        provider_id: str | None = None,
        model: str | None = None,
        generation_config: GenerationConfig | None = None,
        structured_output: StructuredOutputSpec | None = None,
        strategy: ContextStrategy | None = None,
        summary: ConversationSummary | None = None,
        request_id: str | None = None,
        metadata: Mapping[str, str] | None = None,
    ) -> PreparedConversationContext:
        """Prepare model-ready context from an explicit trusted system instruction and history."""
        resolved_meta = self._resolve_model_metadata(
            llm_manager=llm_manager,
            model_metadata=model_metadata,
            provider_id=provider_id,
            model=model,
        )
        return self._builder.build(
            system_instruction=system_instruction,
            current_user_message=current_user_message,
            history=history,
            conversation_id=conversation_id,
            model_metadata=resolved_meta,
            provider=provider_id,
            model=model,
            generation_config=generation_config,
            structured_output=structured_output,
            strategy=strategy,
            summary=summary,
            request_id=request_id,
            metadata=metadata,
        )

    def prepare_prompt_context(
        self,
        prompt_manager: PromptManager,
        prompt_id: str,
        *,
        variables: Mapping[str, Any] | None = None,
        trusted_variables: Mapping[str, Any] | None = None,
        version: str | None = None,
        history: Sequence[object] = (),
        conversation_id: str | None = None,
        llm_manager: LLMManager | None = None,
        model_metadata: ModelMetadata | None = None,
        provider_id: str | None = None,
        model: str | None = None,
        config_override: GenerationConfig | None = None,
        strategy: ContextStrategy | None = None,
        summary: ConversationSummary | None = None,
        request_id: str | None = None,
        extra_metadata: Mapping[str, str] | None = None,
    ) -> PreparedConversationContext:
        """Render a Task 06 prompt template and prepare bounded multi-turn conversation context."""
        rendered = prompt_manager.render(
            prompt_id,
            variables=variables,
            trusted_variables=trusted_variables,
            version=version,
        )
        effective_config = merge_generation_configs(rendered.generation_config, config_override)
        combined_metadata: dict[str, str] = dict(rendered.metadata)
        if extra_metadata is not None:
            for key, val in extra_metadata.items():
                if key in ("prompt_id", "prompt_version", "prompt_category"):
                    continue
                combined_metadata[key] = val

        return self.prepare_context(
            system_instruction=rendered.system_instruction,
            current_user_message=rendered.user_prompt,
            history=history,
            conversation_id=conversation_id,
            llm_manager=llm_manager,
            model_metadata=model_metadata,
            provider_id=provider_id,
            model=model,
            generation_config=effective_config,
            structured_output=rendered.structured_output,
            strategy=strategy,
            summary=summary,
            request_id=request_id,
            metadata=combined_metadata,
        )

    async def generate_with_context(
        self,
        prompt_manager: PromptManager,
        llm_manager: LLMManager,
        prompt_id: str,
        *,
        variables: Mapping[str, Any] | None = None,
        trusted_variables: Mapping[str, Any] | None = None,
        version: str | None = None,
        history: Sequence[object] = (),
        conversation_id: str | None = None,
        provider_id: str | None = None,
        model: str | None = None,
        config_override: GenerationConfig | None = None,
        strategy: ContextStrategy | None = None,
        summary: ConversationSummary | None = None,
        request_id: str | None = None,
        extra_metadata: Mapping[str, str] | None = None,
    ) -> tuple[GenerationResponse, PreparedConversationContext]:
        """Prepare bounded context via PromptManager and execute generation through LLMManager."""
        prepared = self.prepare_prompt_context(
            prompt_manager,
            prompt_id,
            variables=variables,
            trusted_variables=trusted_variables,
            version=version,
            history=history,
            conversation_id=conversation_id,
            llm_manager=llm_manager,
            provider_id=provider_id,
            model=model,
            config_override=config_override,
            strategy=strategy,
            summary=summary,
            request_id=request_id,
            extra_metadata=extra_metadata,
        )
        response = await llm_manager.generate(
            prepared.generation_request,
            provider_id=provider_id,
        )
        return response, prepared
