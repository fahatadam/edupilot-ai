"""Standardized message and conversation sequence contracts."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.llm.contracts.common import validate_safe_metadata_dict
from app.llm.contracts.enums import MessageRole


class LLMMessage(BaseModel):
    """General provider-independent message supporting system, user, assistant, and tool roles.

    Used by prompt assembly and context pipelines (Tasks 06-07) where full transcripts
    including explicit system messages or tool outputs need validated representation.
    """

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    role: MessageRole
    content: str = Field(min_length=1, max_length=32_000)
    message_id: str | None = Field(default=None, min_length=1, max_length=128)
    timestamp: datetime | None = None
    tool_call_id: str | None = Field(default=None, min_length=1, max_length=128)
    tool_name: str | None = Field(default=None, min_length=1, max_length=128)
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="message.metadata")

    @model_validator(mode="after")
    def _validate_role_constraints(self) -> LLMMessage:
        if self.role is MessageRole.TOOL and not self.tool_call_id:
            raise ValueError("Messages with role='tool' must specify 'tool_call_id'.")
        if self.role in (MessageRole.SYSTEM, MessageRole.USER) and (
            self.tool_call_id is not None or self.tool_name is not None
        ):
            raise ValueError(
                f"Messages with role='{self.role}' cannot include tool_call_id or tool_name."
            )
        return self


class ChatMessage(BaseModel):
    """Single conversation turn inside GenerationRequest.history.

    Explicitly forbids `MessageRole.SYSTEM` to prevent system-prompt injection inside
    conversation history; system instructions belong exclusively in `system_instruction`.
    """

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    role: MessageRole
    content: str = Field(min_length=1, max_length=12_000)
    message_id: str | None = Field(default=None, min_length=1, max_length=128)
    timestamp: datetime | None = None
    tool_call_id: str | None = Field(default=None, min_length=1, max_length=128)
    tool_name: str | None = Field(default=None, min_length=1, max_length=128)
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="history.metadata")

    @model_validator(mode="after")
    def _validate_turn_role(self) -> ChatMessage:
        if self.role is MessageRole.SYSTEM:
            raise ValueError(
                "System role is forbidden inside conversation history; pass 'system_instruction'."
            )
        if self.role is MessageRole.TOOL and not self.tool_call_id:
            raise ValueError("Tool history turns require 'tool_call_id'.")
        if self.role is MessageRole.USER and (
            self.tool_call_id is not None or self.tool_name is not None
        ):
            raise ValueError("User history turns cannot include tool_call_id or tool_name.")
        return self


def validate_conversation_history(history: tuple[ChatMessage, ...]) -> tuple[ChatMessage, ...]:
    """Validate ordering, tool-turn placement, and unique message IDs in conversation history."""
    seen_ids: set[str] = set()
    previous_role: MessageRole | None = None

    for index, turn in enumerate(history):
        if turn.message_id is not None:
            if turn.message_id in seen_ids:
                raise ValueError(
                    f"Duplicate message_id '{turn.message_id}' in conversation history."
                )
            seen_ids.add(turn.message_id)

        if turn.role is MessageRole.TOOL and previous_role not in (
            MessageRole.ASSISTANT,
            MessageRole.TOOL,
        ):
            raise ValueError(
                f"Invalid history sequence at index {index}: 'tool' message must follow "
                "an 'assistant' or 'tool' turn."
            )
        previous_role = turn.role

    return history
