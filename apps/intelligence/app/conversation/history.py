"""Deterministic chronological ordering and tool-sequence verification for history."""

from __future__ import annotations

from app.conversation.exceptions import ConversationOrderError
from app.conversation.models import ConversationMessage
from app.llm.contracts import MessageRole


class HistoryProcessor:
    """Orders validated conversation messages deterministically without altering meaning."""

    def order(
        self,
        messages: tuple[ConversationMessage, ...],
        *,
        conversation_id: str | None = None,
    ) -> tuple[ConversationMessage, ...]:
        """Return messages ordered chronologically using explicit sequence or timestamp rules.

        Precedence:
          1. If all messages carry `sequence`: sort strictly by `sequence` ascending
             (matches NestJS `ai_messages.sequence`).
          2. If no messages carry `sequence` and all carry `created_at`: sort by
             `(created_at, original_index)` ascending.
          3. If none carry `sequence` or `created_at`: preserve caller-supplied order.
          4. Mixed partial `sequence` or partial timezone-aware/naive `created_at` metadata
             fails explicitly with `ConversationOrderError` rather than guessing order.
        """
        if not messages:
            return messages
        if len(messages) == 1:
            self._validate_tool_sequence(messages, conversation_id=conversation_id)
            return messages

        has_seq = [m.sequence is not None for m in messages]
        if all(has_seq):
            ordered = tuple(
                sorted(
                    messages,
                    key=lambda msg: msg.sequence if msg.sequence is not None else -1,
                )
            )
        elif any(has_seq):
            raise ConversationOrderError(
                "Partial sequence numbers detected; provide sequence for all messages or none.",
                conversation_id=conversation_id,
            )
        else:
            has_ts = [m.created_at is not None for m in messages]
            if all(has_ts):
                tz_flags = {m.created_at.tzinfo is not None for m in messages if m.created_at}
                if len(tz_flags) > 1:
                    raise ConversationOrderError(
                        "Cannot mix timezone-aware and naive timestamps in conversation history.",
                        conversation_id=conversation_id,
                    )
                indexed = list(enumerate(messages))
                ordered = tuple(
                    msg
                    for _, msg in sorted(
                        indexed,
                        key=lambda pair: (pair[1].created_at, pair[0]),
                    )
                )
            elif any(has_ts):
                raise ConversationOrderError(
                    "Partial timestamps detected; provide created_at for all messages or none.",
                    conversation_id=conversation_id,
                )
            else:
                ordered = messages

        self._validate_tool_sequence(ordered, conversation_id=conversation_id)
        return ordered

    def _validate_tool_sequence(
        self,
        ordered: tuple[ConversationMessage, ...],
        *,
        conversation_id: str | None,
    ) -> None:
        previous_role: MessageRole | None = None
        for idx, msg in enumerate(ordered):
            if msg.role is MessageRole.TOOL and previous_role not in (
                MessageRole.ASSISTANT,
                MessageRole.TOOL,
            ):
                raise ConversationOrderError(
                    f"Invalid message order at index {idx}: 'tool' message must follow "
                    "an 'assistant' or 'tool' turn.",
                    conversation_id=conversation_id,
                )
            previous_role = msg.role
