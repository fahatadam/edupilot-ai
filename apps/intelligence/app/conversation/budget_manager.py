"""Model-aware context-window and token-budget allocation manager.

Computes the exact input budget available for conversation history using:
  Available Input Budget =
      Model Context Limit
      - Reserved Output Budget
      - System Instruction Tokens
      - Request Overhead
      - Safety Margin
"""

from __future__ import annotations

import math

from app.conversation.exceptions import (
    ConversationBudgetError,
    ConversationTokenLimitExceededError,
)
from app.conversation.models import (
    ContextBudgetBreakdown,
    TokenBudgetPolicy,
    TokenCountSource,
)
from app.conversation.token_counter import HeuristicTokenCounter, TokenCounter
from app.llm.contracts import ModelMetadata


class BudgetManager:
    """Calculates and enforces input, output, and history token budgets per model."""

    def __init__(
        self,
        *,
        policy: TokenBudgetPolicy | None = None,
        token_counter: TokenCounter | None = None,
    ) -> None:
        self._policy = policy if policy is not None else TokenBudgetPolicy()
        self._token_counter = (
            token_counter if token_counter is not None else HeuristicTokenCounter()
        )

    @property
    def policy(self) -> TokenBudgetPolicy:
        return self._policy

    @property
    def token_counter(self) -> TokenCounter:
        return self._token_counter

    def resolve_context_window(
        self,
        *,
        model_metadata: ModelMetadata | None,
        conversation_id: str | None = None,
    ) -> tuple[str, int]:
        """Resolve `(model_id, context_window_tokens)` without hardcoding vendor limits."""
        model_id = model_metadata.model_id if model_metadata is not None else "configured-default"
        if model_metadata is not None and model_metadata.context_window_tokens is not None:
            return model_id, model_metadata.context_window_tokens
        if self._policy.default_context_window_tokens is not None:
            return model_id, self._policy.default_context_window_tokens
        if self._policy.require_known_context_window:
            raise ConversationBudgetError(
                f"Context-window limit is not configured for model '{model_id}'.",
                conversation_id=conversation_id,
            )
        raise ConversationBudgetError(
            "Unable to resolve context-window limit; configure ModelMetadata or TokenBudgetPolicy.",
            conversation_id=conversation_id,
        )

    def resolve_reserved_output_tokens(
        self,
        *,
        requested_max_output_tokens: int | None,
        model_metadata: ModelMetadata | None,
        context_window_tokens: int,
        conversation_id: str | None = None,
    ) -> int:
        """Determine output reservation bounded by model and context-window limits."""
        reserved = (
            requested_max_output_tokens
            if requested_max_output_tokens is not None
            else self._policy.default_reserved_output_tokens
        )
        if reserved < 1:
            raise ConversationBudgetError(
                "Reserved output token budget must be at least 1.",
                conversation_id=conversation_id,
            )
        if (
            model_metadata is not None
            and model_metadata.max_output_tokens is not None
            and reserved > model_metadata.max_output_tokens
        ):
            raise ConversationBudgetError(
                f"Reserved output tokens ({reserved}) exceed model max_output_tokens "
                f"({model_metadata.max_output_tokens}).",
                conversation_id=conversation_id,
            )
        if reserved >= context_window_tokens:
            raise ConversationBudgetError(
                f"Reserved output tokens ({reserved}) must be smaller than context window "
                f"({context_window_tokens}).",
                conversation_id=conversation_id,
            )
        return reserved

    def calculate_initial_budget(
        self,
        *,
        system_instruction: str,
        current_user_message: str,
        model_metadata: ModelMetadata | None,
        requested_max_output_tokens: int | None = None,
        conversation_id: str | None = None,
    ) -> ContextBudgetBreakdown:
        """Compute available input and history budgets, failing fast if user message won't fit."""
        model_id, context_window = self.resolve_context_window(
            model_metadata=model_metadata,
            conversation_id=conversation_id,
        )
        reserved_output = self.resolve_reserved_output_tokens(
            requested_max_output_tokens=requested_max_output_tokens,
            model_metadata=model_metadata,
            context_window_tokens=context_window,
            conversation_id=conversation_id,
        )

        sys_count = self._token_counter.count_text(system_instruction, model_id=model_id)
        current_count = self._token_counter.count_text(current_user_message, model_id=model_id)
        current_total = current_count.tokens + self._policy.per_message_overhead_tokens

        ratio_margin = math.ceil(context_window * float(self._policy.safety_margin_ratio))
        safety_margin = max(self._policy.safety_margin_tokens, ratio_margin)

        available_input_budget = (
            context_window
            - reserved_output
            - sys_count.tokens
            - self._policy.request_overhead_tokens
            - safety_margin
        )
        if available_input_budget <= 0:
            raise ConversationBudgetError(
                "Configured output reservation, system instruction, overhead, and safety margin "
                "exhaust the model context window.",
                conversation_id=conversation_id,
            )

        if current_total > available_input_budget:
            raise ConversationTokenLimitExceededError(
                f"Current user message requires approximately {current_total} tokens, "
                f"exceeding the available input budget ({available_input_budget} tokens).",
                conversation_id=conversation_id,
            )

        available_history_budget = available_input_budget - current_total
        any_estimated = sys_count.is_estimated or current_count.is_estimated
        source = TokenCountSource.ESTIMATED if any_estimated else TokenCountSource.PROVIDER
        estimated_input = sys_count.tokens + self._policy.request_overhead_tokens + current_total

        return ContextBudgetBreakdown(
            model_id=model_id,
            context_window_tokens=context_window,
            reserved_output_tokens=reserved_output,
            system_instruction_tokens=sys_count.tokens,
            request_overhead_tokens=self._policy.request_overhead_tokens,
            safety_margin_tokens=safety_margin,
            available_input_budget=available_input_budget,
            current_message_tokens=current_total,
            available_history_budget=available_history_budget,
            summary_tokens=0,
            history_tokens=0,
            estimated_input_tokens=estimated_input,
            token_count_source=source,
            is_token_count_estimated=any_estimated,
        )

    def finalize_budget(
        self,
        initial: ContextBudgetBreakdown,
        *,
        summary_tokens: int,
        history_tokens: int,
        history_is_estimated: bool,
    ) -> ContextBudgetBreakdown:
        """Return updated breakdown reflecting selected summary and historical tokens."""
        total_estimated_input = (
            initial.system_instruction_tokens
            + initial.request_overhead_tokens
            + summary_tokens
            + history_tokens
            + initial.current_message_tokens
        )
        any_estimated = initial.is_token_count_estimated or history_is_estimated
        source = TokenCountSource.ESTIMATED if any_estimated else TokenCountSource.PROVIDER
        return initial.model_copy(
            update={
                "summary_tokens": summary_tokens,
                "history_tokens": history_tokens,
                "estimated_input_tokens": total_estimated_input,
                "token_count_source": source,
                "is_token_count_estimated": any_estimated,
            }
        )
