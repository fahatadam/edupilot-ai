"""Deterministic conversation-history truncation and selection strategies.

Supports:
  - `SlidingWindowStrategy`: retains newest messages fitting within history budget.
  - `RecentExchangePriorityStrategy`: keeps newest complete user/assistant exchanges
    so assistant replies are not stranded without their initiating user prompt.
  - `SummaryAndRecentStrategy`: reserves space for a validated derived summary
    (as an untrusted `user`-role archival note) and keeps recent post-summary turns.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol, runtime_checkable

from app.conversation.models import ContextStrategy, ConversationMessage
from app.conversation.summaries import (
    ConversationSummary,
    format_summary_as_history_message,
    validate_summary_for_conversation,
)
from app.conversation.token_counter import TokenCounter
from app.llm.contracts import MessageRole


@dataclass(frozen=True)
class TruncationResult:
    """Deterministic output produced by a history truncation strategy."""

    strategy: ContextStrategy
    included_messages: tuple[ConversationMessage, ...]
    excluded_messages: tuple[ConversationMessage, ...]
    summary_message: ConversationMessage | None
    summary_tokens: int
    history_tokens: int
    is_token_count_estimated: bool
    truncated: bool


@runtime_checkable
class TruncationStrategy(Protocol):
    """Common interface for history selection within a computed token budget."""

    @property
    def strategy_id(self) -> ContextStrategy: ...

    def select(
        self,
        messages: tuple[ConversationMessage, ...],
        *,
        available_history_budget: int,
        model_id: str,
        token_counter: TokenCounter,
        per_message_overhead: int,
        summary: ConversationSummary | None = None,
        conversation_id: str | None = None,
    ) -> TruncationResult: ...


class SlidingWindowStrategy:
    """Retains the most recent messages that fit, preserving strict chronological order."""

    @property
    def strategy_id(self) -> ContextStrategy:
        return ContextStrategy.SLIDING_WINDOW

    def select(
        self,
        messages: tuple[ConversationMessage, ...],
        *,
        available_history_budget: int,
        model_id: str,
        token_counter: TokenCounter,
        per_message_overhead: int,
        summary: ConversationSummary | None = None,
        conversation_id: str | None = None,
    ) -> TruncationResult:
        if not messages or available_history_budget <= 0:
            return TruncationResult(
                strategy=self.strategy_id,
                included_messages=(),
                excluded_messages=messages,
                summary_message=None,
                summary_tokens=0,
                history_tokens=0,
                is_token_count_estimated=False,
                truncated=bool(messages),
            )

        selected_rev: list[ConversationMessage] = []
        used_tokens = 0
        any_estimated = False

        for msg in reversed(messages):
            counted = token_counter.count_message(
                msg,
                model_id=model_id,
                per_message_overhead=per_message_overhead,
            )
            if used_tokens + counted.tokens > available_history_budget:
                break
            selected_rev.append(msg)
            used_tokens += counted.tokens
            if counted.is_estimated:
                any_estimated = True

        included = tuple(reversed(selected_rev))
        excluded = messages[: len(messages) - len(included)]
        return TruncationResult(
            strategy=self.strategy_id,
            included_messages=included,
            excluded_messages=excluded,
            summary_message=None,
            summary_tokens=0,
            history_tokens=used_tokens,
            is_token_count_estimated=any_estimated,
            truncated=bool(excluded),
        )


def _group_into_exchanges(
    messages: tuple[ConversationMessage, ...],
) -> list[tuple[ConversationMessage, ...]]:
    """Group chronologically ordered turns into user-initiated conversational exchanges."""
    groups: list[tuple[ConversationMessage, ...]] = []
    current_group: list[ConversationMessage] = []

    for msg in messages:
        if msg.role is MessageRole.USER and current_group:
            groups.append(tuple(current_group))
            current_group = [msg]
        else:
            current_group.append(msg)

    if current_group:
        groups.append(tuple(current_group))
    return groups


class RecentExchangePriorityStrategy:
    """Retains the newest complete user/assistant exchanges within the available budget."""

    @property
    def strategy_id(self) -> ContextStrategy:
        return ContextStrategy.RECENT_EXCHANGE_PRIORITY

    def select(
        self,
        messages: tuple[ConversationMessage, ...],
        *,
        available_history_budget: int,
        model_id: str,
        token_counter: TokenCounter,
        per_message_overhead: int,
        summary: ConversationSummary | None = None,
        conversation_id: str | None = None,
    ) -> TruncationResult:
        if not messages or available_history_budget <= 0:
            return TruncationResult(
                strategy=self.strategy_id,
                included_messages=(),
                excluded_messages=messages,
                summary_message=None,
                summary_tokens=0,
                history_tokens=0,
                is_token_count_estimated=False,
                truncated=bool(messages),
            )

        exchanges = _group_into_exchanges(messages)
        selected_groups_rev: list[tuple[ConversationMessage, ...]] = []
        used_tokens = 0
        any_estimated = False

        for group in reversed(exchanges):
            counted = token_counter.count_messages(
                group,
                model_id=model_id,
                per_message_overhead=per_message_overhead,
            )
            if used_tokens + counted.tokens > available_history_budget:
                break
            selected_groups_rev.append(group)
            used_tokens += counted.tokens
            if counted.is_estimated:
                any_estimated = True

        included_list: list[ConversationMessage] = []
        for group in reversed(selected_groups_rev):
            included_list.extend(group)
        included = tuple(included_list)
        excluded = messages[: len(messages) - len(included)]

        return TruncationResult(
            strategy=self.strategy_id,
            included_messages=included,
            excluded_messages=excluded,
            summary_message=None,
            summary_tokens=0,
            history_tokens=used_tokens,
            is_token_count_estimated=any_estimated,
            truncated=bool(excluded),
        )


class SummaryAndRecentStrategy:
    """Pairs an optional derived summary with recent post-summary conversational exchanges."""

    def __init__(self, *, recent_strategy: TruncationStrategy | None = None) -> None:
        self._recent_strategy = (
            recent_strategy if recent_strategy is not None else RecentExchangePriorityStrategy()
        )

    @property
    def strategy_id(self) -> ContextStrategy:
        return ContextStrategy.SUMMARY_AND_RECENT

    def select(
        self,
        messages: tuple[ConversationMessage, ...],
        *,
        available_history_budget: int,
        model_id: str,
        token_counter: TokenCounter,
        per_message_overhead: int,
        summary: ConversationSummary | None = None,
        conversation_id: str | None = None,
    ) -> TruncationResult:
        if summary is None:
            fallback = self._recent_strategy.select(
                messages,
                available_history_budget=available_history_budget,
                model_id=model_id,
                token_counter=token_counter,
                per_message_overhead=per_message_overhead,
            )
            return TruncationResult(
                strategy=self.strategy_id,
                included_messages=fallback.included_messages,
                excluded_messages=fallback.excluded_messages,
                summary_message=None,
                summary_tokens=0,
                history_tokens=fallback.history_tokens,
                is_token_count_estimated=fallback.is_token_count_estimated,
                truncated=fallback.truncated,
            )

        validated_summary = validate_summary_for_conversation(
            summary,
            expected_conversation_id=conversation_id,
        )
        summary_msg = format_summary_as_history_message(validated_summary)
        summary_counted = token_counter.count_message(
            summary_msg,
            model_id=model_id,
            per_message_overhead=per_message_overhead,
        )

        # Exclude messages already covered by summary.covered_through_sequence to avoid duplication.
        if validated_summary.covered_through_sequence is not None:
            covered_excluded: list[ConversationMessage] = []
            remaining_candidates: list[ConversationMessage] = []
            for msg in messages:
                if (
                    msg.sequence is not None
                    and msg.sequence <= validated_summary.covered_through_sequence
                ):
                    covered_excluded.append(msg)
                else:
                    remaining_candidates.append(msg)
            candidates = tuple(remaining_candidates)
            prior_excluded = tuple(covered_excluded)
        else:
            candidates = messages
            prior_excluded = ()

        if summary_counted.tokens > available_history_budget:
            # Summary itself doesn't fit; fall back safely to recent original messages only.
            fallback = self._recent_strategy.select(
                messages,
                available_history_budget=available_history_budget,
                model_id=model_id,
                token_counter=token_counter,
                per_message_overhead=per_message_overhead,
            )
            return TruncationResult(
                strategy=self.strategy_id,
                included_messages=fallback.included_messages,
                excluded_messages=fallback.excluded_messages,
                summary_message=None,
                summary_tokens=0,
                history_tokens=fallback.history_tokens,
                is_token_count_estimated=fallback.is_token_count_estimated,
                truncated=True,
            )

        remaining_budget = available_history_budget - summary_counted.tokens
        recent = self._recent_strategy.select(
            candidates,
            available_history_budget=remaining_budget,
            model_id=model_id,
            token_counter=token_counter,
            per_message_overhead=per_message_overhead,
        )
        total_excluded = prior_excluded + recent.excluded_messages
        return TruncationResult(
            strategy=self.strategy_id,
            included_messages=recent.included_messages,
            excluded_messages=total_excluded,
            summary_message=summary_msg,
            summary_tokens=summary_counted.tokens,
            history_tokens=recent.history_tokens,
            is_token_count_estimated=summary_counted.is_estimated
            or recent.is_token_count_estimated,
            truncated=bool(total_excluded),
        )


DEFAULT_TRUNCATION_STRATEGIES: dict[ContextStrategy, TruncationStrategy] = {
    ContextStrategy.SLIDING_WINDOW: SlidingWindowStrategy(),
    ContextStrategy.RECENT_EXCHANGE_PRIORITY: RecentExchangePriorityStrategy(),
    ContextStrategy.SUMMARY_AND_RECENT: SummaryAndRecentStrategy(),
}
