"""Validation of conversation message structure, roles, isolation, and uniqueness."""

from __future__ import annotations

from collections.abc import Sequence

from pydantic import ValidationError

from app.conversation.exceptions import (
    ConversationIdentifierError,
    ConversationMessageError,
    ConversationOrderError,
)
from app.conversation.models import ConversationMessage, validate_conversation_id
from app.llm.contracts import MessageRole


class MessageValidator:
    """Enforces role separation, conversation isolation, and message integrity."""

    def __init__(self, *, reject_system_in_history: bool = True) -> None:
        self._reject_system_in_history = reject_system_in_history

    def validate_conversation_identifier(self, conversation_id: str | None) -> str | None:
        """Validate an optional conversation identifier safely without echoing raw bad inputs."""
        if conversation_id is None:
            return None
        try:
            return validate_conversation_id(conversation_id)
        except ValueError as error:
            raise ConversationIdentifierError("Invalid conversation identifier format.") from error

    def validate_current_message(self, content: str, *, conversation_id: str | None = None) -> str:
        """Ensure the current student turn is non-empty valid text within safe bounds."""
        if not isinstance(content, str) or not content.strip():
            raise ConversationMessageError(
                "Current user message cannot be empty or whitespace-only.",
                conversation_id=conversation_id,
            )
        if len(content) > 100_000:
            raise ConversationMessageError(
                "Current user message exceeds maximum permitted length (100000 characters).",
                conversation_id=conversation_id,
            )
        return content

    def validate_history(
        self,
        messages: Sequence[object],
        *,
        conversation_id: str | None = None,
    ) -> tuple[ConversationMessage, ...]:
        """Validate every message, enforce conversation isolation, and block system injection."""
        active_conv_id = self.validate_conversation_identifier(conversation_id)
        validated: list[ConversationMessage] = []
        seen_message_ids: set[str] = set()
        seen_sequences: set[int] = set()
        inferred_conv_id: str | None = active_conv_id

        for idx, raw in enumerate(messages):
            if isinstance(raw, ConversationMessage):
                msg = raw
            elif isinstance(raw, dict):
                try:
                    msg = ConversationMessage.model_validate(raw)
                except ValidationError as error:
                    raise ConversationMessageError(
                        f"Conversation message at index {idx} failed schema validation.",
                        conversation_id=active_conv_id,
                    ) from error
            else:
                raise ConversationMessageError(
                    f"Conversation message at index {idx} must be a ConversationMessage or dict.",
                    conversation_id=active_conv_id,
                )

            if self._reject_system_in_history and msg.role is MessageRole.SYSTEM:
                raise ConversationMessageError(
                    f"Unauthorized 'system' role message in conversation history at index {idx}; "
                    "trusted system instructions must originate from PromptManager.",
                    conversation_id=active_conv_id,
                )

            # Enforce strict single-conversation isolation (never mix unrelated threads).
            if msg.conversation_id is not None:
                if inferred_conv_id is None:
                    inferred_conv_id = msg.conversation_id
                elif msg.conversation_id != inferred_conv_id:
                    raise ConversationMessageError(
                        "Conversation history contains messages from multiple conversations.",
                        conversation_id=inferred_conv_id,
                    )

            if msg.message_id is not None:
                if msg.message_id in seen_message_ids:
                    raise ConversationOrderError(
                        f"Duplicate message_id '{msg.message_id}' detected in conversation history.",
                        conversation_id=inferred_conv_id,
                    )
                seen_message_ids.add(msg.message_id)

            if msg.sequence is not None:
                if msg.sequence in seen_sequences:
                    raise ConversationOrderError(
                        f"Duplicate sequence number {msg.sequence} detected in conversation history.",
                        conversation_id=inferred_conv_id,
                    )
                seen_sequences.add(msg.sequence)

            validated.append(msg)

        return tuple(validated)
