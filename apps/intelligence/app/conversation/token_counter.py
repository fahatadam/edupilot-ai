"""Provider-independent token counting and conservative fallback estimation.

Zero vendor SDK imports. Always distinguishes exact provider-reported counts
(`TokenCountSource.PROVIDER`, `is_estimated=False`) from local heuristic estimates
(`TokenCountSource.ESTIMATED`, `is_estimated=True`).
"""

from __future__ import annotations

import math
import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Protocol, runtime_checkable

from app.conversation.models import ConversationMessage, TokenCountSource

_WORD_OR_PUNCT_RE = re.compile(r"\w+|[^\w\s]", re.UNICODE)


@dataclass(frozen=True)
class TokenCountResult:
    """Normalized token count paired with its model ID and provenance source."""

    tokens: int
    model_id: str
    source: TokenCountSource
    is_estimated: bool


@runtime_checkable
class TokenCounter(Protocol):
    """Abstract interface implemented by exact provider counters and fallback estimators."""

    def count_text(
        self,
        text: str,
        *,
        model_id: str,
    ) -> TokenCountResult:
        """Count or estimate tokens for raw text (system instruction or prompt)."""
        ...

    def count_message(
        self,
        message: ConversationMessage,
        *,
        model_id: str,
        per_message_overhead: int = 4,
    ) -> TokenCountResult:
        """Count or estimate tokens for one conversation message including framing overhead."""
        ...

    def count_messages(
        self,
        messages: Sequence[ConversationMessage],
        *,
        model_id: str,
        per_message_overhead: int = 4,
    ) -> TokenCountResult:
        """Aggregate token count across an ordered sequence of conversation messages."""
        ...


class HeuristicTokenCounter:
    """Conservative, dependency-free fallback estimator when provider token counting is absent.

    Important limitation: Local estimation cannot match vendor BPE/SentencePiece tokenizers
    exactly across all scripts, code, or symbols. To avoid silently underestimating and
    triggering upstream context-limit failures, this estimator takes the maximum of:
      - character density (`ceil(len(text) / chars_per_token)`), default `3.5`
      - lexical chunks (`ceil(len(word_and_punct_tokens) * 1.15)`)
    plus per-message role/framing overhead.
    """

    def __init__(self, *, chars_per_token: float = 3.5) -> None:
        if chars_per_token <= 0.5 or not math.isfinite(chars_per_token):
            raise ValueError("chars_per_token must be a finite number greater than 0.5.")
        self._chars_per_token = chars_per_token

    def _estimate_raw(self, text: str) -> int:
        if not text:
            return 0
        char_estimate = math.ceil(len(text) / self._chars_per_token)
        chunk_count = len(_WORD_OR_PUNCT_RE.findall(text))
        chunk_estimate = math.ceil(chunk_count * 1.15)
        return max(1, char_estimate, chunk_estimate)

    def count_text(self, text: str, *, model_id: str) -> TokenCountResult:
        return TokenCountResult(
            tokens=self._estimate_raw(text),
            model_id=model_id,
            source=TokenCountSource.ESTIMATED,
            is_estimated=True,
        )

    def count_message(
        self,
        message: ConversationMessage,
        *,
        model_id: str,
        per_message_overhead: int = 4,
    ) -> TokenCountResult:
        if message.token_count is not None:
            return TokenCountResult(
                tokens=message.token_count + per_message_overhead,
                model_id=model_id,
                source=TokenCountSource.PROVIDER,
                is_estimated=False,
            )
        role_tokens = self._estimate_raw(str(message.role))
        content_tokens = self._estimate_raw(message.content)
        return TokenCountResult(
            tokens=role_tokens + content_tokens + per_message_overhead,
            model_id=model_id,
            source=TokenCountSource.ESTIMATED,
            is_estimated=True,
        )

    def count_messages(
        self,
        messages: Sequence[ConversationMessage],
        *,
        model_id: str,
        per_message_overhead: int = 4,
    ) -> TokenCountResult:
        if not messages:
            return TokenCountResult(
                tokens=0,
                model_id=model_id,
                source=TokenCountSource.ESTIMATED,
                is_estimated=True,
            )
        total = 0
        any_estimated = False
        for msg in messages:
            counted = self.count_message(
                msg,
                model_id=model_id,
                per_message_overhead=per_message_overhead,
            )
            total += counted.tokens
            if counted.is_estimated:
                any_estimated = True
        return TokenCountResult(
            tokens=total,
            model_id=model_id,
            source=TokenCountSource.ESTIMATED if any_estimated else TokenCountSource.PROVIDER,
            is_estimated=any_estimated,
        )


class ProviderTokenCounterAdapter:
    """Wraps an optional exact provider token-counting function with heuristic fallback."""

    def __init__(
        self,
        exact_counter: Callable[[str, str], int | None],
        *,
        fallback: TokenCounter | None = None,
    ) -> None:
        self._exact_counter = exact_counter
        self._fallback = fallback if fallback is not None else HeuristicTokenCounter()

    def count_text(self, text: str, *, model_id: str) -> TokenCountResult:
        exact = self._exact_counter(text, model_id)
        if exact is not None and not isinstance(exact, bool) and exact >= 0:
            return TokenCountResult(
                tokens=int(exact),
                model_id=model_id,
                source=TokenCountSource.PROVIDER,
                is_estimated=False,
            )
        return self._fallback.count_text(text, model_id=model_id)

    def count_message(
        self,
        message: ConversationMessage,
        *,
        model_id: str,
        per_message_overhead: int = 4,
    ) -> TokenCountResult:
        if message.token_count is not None:
            return TokenCountResult(
                tokens=message.token_count + per_message_overhead,
                model_id=model_id,
                source=TokenCountSource.PROVIDER,
                is_estimated=False,
            )
        text_result = self.count_text(f"{message.role}: {message.content}", model_id=model_id)
        return TokenCountResult(
            tokens=text_result.tokens + per_message_overhead,
            model_id=model_id,
            source=text_result.source,
            is_estimated=text_result.is_estimated,
        )

    def count_messages(
        self,
        messages: Sequence[ConversationMessage],
        *,
        model_id: str,
        per_message_overhead: int = 4,
    ) -> TokenCountResult:
        if not messages:
            return self._fallback.count_messages(
                messages,
                model_id=model_id,
                per_message_overhead=per_message_overhead,
            )
        total = 0
        any_estimated = False
        for msg in messages:
            counted = self.count_message(
                msg,
                model_id=model_id,
                per_message_overhead=per_message_overhead,
            )
            total += counted.tokens
            if counted.is_estimated:
                any_estimated = True
        return TokenCountResult(
            tokens=total,
            model_id=model_id,
            source=TokenCountSource.ESTIMATED if any_estimated else TokenCountSource.PROVIDER,
            is_estimated=any_estimated,
        )
