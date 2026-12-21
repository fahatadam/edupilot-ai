"""Assembles validated conversation context and trusted instructions into GenerationRequest.

Contains zero vendor SDK imports. Reuses Task 05 `GenerationRequest`, `ChatMessage`,
and `GenerationConfig` contracts exclusively.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence

from pydantic import ValidationError

from app.conversation.budget_manager import BudgetManager
from app.conversation.exceptions import ConversationContextError
from app.conversation.history import HistoryProcessor
from app.conversation.message_validator import MessageValidator
from app.conversation.models import (
    ContextPreparationMetadata,
    ContextStrategy,
    ConversationMessage,
    PreparedConversationContext,
)
from app.conversation.summaries import ConversationSummary
from app.conversation.truncation import DEFAULT_TRUNCATION_STRATEGIES, TruncationStrategy
from app.llm.contracts import (
    ChatMessage,
    GenerationConfig,
    GenerationRequest,
    ModelMetadata,
    StructuredOutputSpec,
)

# Matches Task 05 GenerationRequest.history max_length constraint.
_MAX_REQUEST_HISTORY_ITEMS = 50


class ContextBuilder:
    """Combines trusted instructions, ordered history, budgets, and truncation rules."""

    def __init__(
        self,
        *,
        validator: MessageValidator | None = None,
        history_processor: HistoryProcessor | None = None,
        budget_manager: BudgetManager | None = None,
        strategies: Mapping[ContextStrategy, TruncationStrategy] | None = None,
        default_strategy: ContextStrategy = ContextStrategy.RECENT_EXCHANGE_PRIORITY,
        max_history_messages: int = _MAX_REQUEST_HISTORY_ITEMS,
    ) -> None:
        if max_history_messages < 1 or max_history_messages > _MAX_REQUEST_HISTORY_ITEMS:
            raise ValueError(
                f"max_history_messages must be between 1 and {_MAX_REQUEST_HISTORY_ITEMS}."
            )
        self._validator = validator if validator is not None else MessageValidator()
        self._history_processor = (
            history_processor if history_processor is not None else HistoryProcessor()
        )
        self._budget_manager = budget_manager if budget_manager is not None else BudgetManager()
        self._strategies: dict[ContextStrategy, TruncationStrategy] = (
            dict(strategies) if strategies is not None else dict(DEFAULT_TRUNCATION_STRATEGIES)
        )
        self._default_strategy = default_strategy
        self._max_history_messages = max_history_messages

    @property
    def budget_manager(self) -> BudgetManager:
        return self._budget_manager

    @property
    def default_strategy(self) -> ContextStrategy:
        return self._default_strategy

    def build(
        self,
        *,
        system_instruction: str,
        current_user_message: str,
        history: Sequence[object] = (),
        conversation_id: str | None = None,
        model_metadata: ModelMetadata | None = None,
        provider: str | None = None,
        model: str | None = None,
        generation_config: GenerationConfig | None = None,
        structured_output: StructuredOutputSpec | None = None,
        strategy: ContextStrategy | None = None,
        summary: ConversationSummary | None = None,
        request_id: str | None = None,
        metadata: Mapping[str, str] | None = None,
    ) -> PreparedConversationContext:
        """Validate, order, budget, truncate, and package a model-ready GenerationRequest."""
        if not isinstance(system_instruction, str) or not system_instruction.strip():
            raise ConversationContextError(
                "Trusted system_instruction is required to build conversation context.",
                conversation_id=conversation_id,
            )

        active_conv_id = self._validator.validate_conversation_identifier(conversation_id)
        validated_current = self._validator.validate_current_message(
            current_user_message,
            conversation_id=active_conv_id,
        )
        validated_history = self._validator.validate_history(
            history,
            conversation_id=active_conv_id,
        )

        # Adopt inferred conversation_id when messages share one and caller omitted it.
        if active_conv_id is None:
            for msg in validated_history:
                if msg.conversation_id is not None:
                    active_conv_id = msg.conversation_id
                    break

        ordered_history = self._history_processor.order(
            validated_history,
            conversation_id=active_conv_id,
        )

        active_config = generation_config if generation_config is not None else GenerationConfig()
        initial_budget = self._budget_manager.calculate_initial_budget(
            system_instruction=system_instruction,
            current_user_message=validated_current,
            model_metadata=model_metadata,
            requested_max_output_tokens=active_config.max_output_tokens,
            conversation_id=active_conv_id,
        )

        chosen_strategy_id = strategy if strategy is not None else self._default_strategy
        truncator = self._strategies.get(chosen_strategy_id)
        if truncator is None:
            raise ConversationContextError(
                f"Context truncation strategy '{chosen_strategy_id}' is not registered.",
                conversation_id=active_conv_id,
            )

        # Enforce Task 05 GenerationRequest.history count ceiling deterministically.
        pre_excluded: tuple[ConversationMessage, ...] = ()
        candidate_history = ordered_history
        reserved_for_summary = (
            1
            if chosen_strategy_id is ContextStrategy.SUMMARY_AND_RECENT and summary is not None
            else 0
        )
        max_raw_messages = max(0, self._max_history_messages - reserved_for_summary)
        if len(candidate_history) > max_raw_messages:
            split_idx = len(candidate_history) - max_raw_messages
            pre_excluded = candidate_history[:split_idx]
            candidate_history = candidate_history[split_idx:]

        truncation_result = truncator.select(
            candidate_history,
            available_history_budget=initial_budget.available_history_budget,
            model_id=initial_budget.model_id,
            token_counter=self._budget_manager.token_counter,
            per_message_overhead=self._budget_manager.policy.per_message_overhead_tokens,
            summary=summary,
            conversation_id=active_conv_id,
        )

        final_messages: list[ChatMessage] = []
        if truncation_result.summary_message is not None:
            final_messages.append(truncation_result.summary_message.to_chat_message())
        for msg in truncation_result.included_messages:
            final_messages.append(msg.to_chat_message())

        all_excluded = pre_excluded + truncation_result.excluded_messages
        final_budget = self._budget_manager.finalize_budget(
            initial_budget,
            summary_tokens=truncation_result.summary_tokens,
            history_tokens=truncation_result.history_tokens,
            history_is_estimated=truncation_result.is_token_count_estimated,
        )

        combined_metadata: dict[str, str] = {}
        if metadata is not None:
            combined_metadata.update(metadata)
        if active_conv_id is not None:
            combined_metadata["conversation_id"] = active_conv_id

        try:
            gen_request = GenerationRequest(
                prompt=validated_current,
                system_instruction=system_instruction,
                history=tuple(final_messages),
                provider=provider or (model_metadata.provider_id if model_metadata else None),
                model=model or (model_metadata.model_id if model_metadata else None),
                config=active_config,
                structured_output=structured_output,
                request_id=request_id,
                metadata=combined_metadata,
            )
        except ValidationError as error:
            raise ConversationContextError(
                "Prepared conversation context failed GenerationRequest validation.",
                conversation_id=active_conv_id,
            ) from error

        excluded_ids = tuple(msg.message_id for msg in all_excluded if msg.message_id is not None)
        context_meta = ContextPreparationMetadata(
            conversation_id=active_conv_id,
            messages_received=len(ordered_history),
            messages_included=len(truncation_result.included_messages),
            messages_excluded=len(all_excluded),
            excluded_message_ids=excluded_ids,
            estimated_input_tokens=final_budget.estimated_input_tokens,
            reserved_output_tokens=final_budget.reserved_output_tokens,
            available_input_budget=final_budget.available_input_budget,
            strategy=truncation_result.strategy,
            truncated=bool(all_excluded) or truncation_result.truncated,
            summary_used=truncation_result.summary_message is not None,
            summary_version=(
                str(summary.version)
                if truncation_result.summary_message is not None and summary is not None
                else None
            ),
            model_id=final_budget.model_id,
            provider_id=gen_request.provider,
            token_count_source=final_budget.token_count_source,
            is_token_count_estimated=final_budget.is_token_count_estimated,
        )

        return PreparedConversationContext(
            generation_request=gen_request,
            context_metadata=context_meta,
            budget=final_budget,
        )
