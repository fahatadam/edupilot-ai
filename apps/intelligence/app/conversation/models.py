"""Standardized conversation-context models reusing Task 05 LLM contracts.

Contains zero vendor SDK imports and never duplicates `MessageRole`, `ChatMessage`,
`GenerationConfig`, or `GenerationRequest`.
"""

from __future__ import annotations

import re
from datetime import datetime
from enum import StrEnum
from typing import Any

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictFloat,
    StrictInt,
    field_validator,
    model_validator,
)

from app.llm.contracts import (
    ChatMessage,
    GenerationRequest,
    MessageRole,
    validate_safe_metadata_dict,
)

_CONVERSATION_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")


def validate_conversation_id(value: str) -> str:
    """Validate a safe, non-blank conversation identifier without path traversal."""
    cleaned = value.strip()
    if not cleaned or ".." in cleaned or not _CONVERSATION_ID_RE.fullmatch(cleaned):
        raise ValueError(
            "conversation_id must be 1-128 alphanumeric, '.', '_', ':' or '-' characters "
            "without whitespace or '..'."
        )
    return cleaned


class ContextStrategy(StrEnum):
    """Deterministic conversation-history selection strategies."""

    SLIDING_WINDOW = "sliding_window"
    RECENT_EXCHANGE_PRIORITY = "recent_exchange_priority"
    SUMMARY_AND_RECENT = "summary_and_recent"


class TokenCountSource(StrEnum):
    """Distinguishes exact provider token counts from local heuristic estimates."""

    PROVIDER = "provider"
    ESTIMATED = "estimated"


class ConversationMessage(BaseModel):
    """Provider-independent conversation message for ordering, budgeting, and selection.

    Reuses Task 05 `MessageRole` and maps cleanly into `ChatMessage` for LLM requests.
    Note: `system`-role messages are permitted here only for explicit audit/rejection
    checks by `MessageValidator`; they are never promoted from user content and are
    rejected when preparing model history.
    """

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    role: MessageRole
    content: str = Field(min_length=1, max_length=32_000)
    conversation_id: str | None = Field(default=None, min_length=1, max_length=128)
    message_id: str | None = Field(default=None, min_length=1, max_length=128)
    sequence: StrictInt | None = Field(default=None, ge=0)
    created_at: datetime | None = None
    token_count: StrictInt | None = Field(default=None, ge=0)
    tool_call_id: str | None = Field(default=None, min_length=1, max_length=128)
    tool_name: str | None = Field(default=None, min_length=1, max_length=128)
    is_summary: bool = False
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("conversation_id")
    @classmethod
    def _check_conversation_id(cls, value: str | None) -> str | None:
        return validate_conversation_id(value) if value is not None else None

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="conversation_message.metadata")

    @model_validator(mode="after")
    def _check_role_and_summary_invariants(self) -> ConversationMessage:
        if self.is_summary and self.role is MessageRole.SYSTEM:
            raise ValueError("Derived conversation summaries cannot use role='system'.")
        if self.role is MessageRole.TOOL and not self.tool_call_id:
            raise ValueError("Tool conversation messages must specify 'tool_call_id'.")
        if self.role in (MessageRole.SYSTEM, MessageRole.USER) and (
            self.tool_call_id is not None or self.tool_name is not None
        ):
            raise ValueError(
                f"Messages with role='{self.role}' cannot include tool_call_id or tool_name."
            )
        return self

    def to_chat_message(self) -> ChatMessage:
        """Convert to a Task 05 `ChatMessage` (forbids `system` role and enforces bounds)."""
        safe_metadata: dict[str, Any] = dict(self.metadata)
        if self.is_summary:
            safe_metadata["is_summary"] = True
        if self.conversation_id is not None:
            safe_metadata["conversation_id"] = self.conversation_id
        return ChatMessage(
            role=self.role,
            content=self.content,
            message_id=self.message_id,
            timestamp=self.created_at,
            tool_call_id=self.tool_call_id,
            tool_name=self.tool_name,
            metadata=safe_metadata,
        )

    @classmethod
    def from_chat_message(
        cls,
        message: ChatMessage,
        *,
        conversation_id: str | None = None,
        sequence: int | None = None,
        token_count: int | None = None,
    ) -> ConversationMessage:
        """Promote a Task 05 `ChatMessage` into a `ConversationMessage` for context prep."""
        return cls(
            role=message.role,
            content=message.content,
            conversation_id=conversation_id,
            message_id=message.message_id,
            sequence=sequence,
            created_at=message.timestamp,
            token_count=token_count,
            tool_call_id=message.tool_call_id,
            tool_name=message.tool_name,
            metadata=dict(message.metadata),
        )


class TokenBudgetPolicy(BaseModel):
    """Configurable model-aware context-window and token-budget allocation policy."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    default_context_window_tokens: StrictInt | None = Field(default=None, ge=128, le=10_000_000)
    default_reserved_output_tokens: StrictInt = Field(default=1_024, ge=1, le=65_536)
    request_overhead_tokens: StrictInt = Field(default=64, ge=0, le=8_192)
    per_message_overhead_tokens: StrictInt = Field(default=4, ge=0, le=128)
    safety_margin_tokens: StrictInt = Field(default=128, ge=0, le=16_384)
    safety_margin_ratio: StrictFloat | StrictInt = Field(
        default=0.05,
        ge=0.0,
        le=0.5,
        allow_inf_nan=False,
    )
    require_known_context_window: bool = True


class ContextBudgetBreakdown(BaseModel):
    """Transparent breakdown of the calculated input/history token budget."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    model_id: str = Field(min_length=1, max_length=200)
    context_window_tokens: StrictInt = Field(ge=1)
    reserved_output_tokens: StrictInt = Field(ge=1)
    system_instruction_tokens: StrictInt = Field(ge=0)
    request_overhead_tokens: StrictInt = Field(ge=0)
    safety_margin_tokens: StrictInt = Field(ge=0)
    available_input_budget: StrictInt = Field(ge=0)
    current_message_tokens: StrictInt = Field(ge=0)
    available_history_budget: StrictInt = Field(ge=0)
    summary_tokens: StrictInt = Field(default=0, ge=0)
    history_tokens: StrictInt = Field(default=0, ge=0)
    estimated_input_tokens: StrictInt = Field(ge=0)
    token_count_source: TokenCountSource
    is_token_count_estimated: bool


class ContextPreparationMetadata(BaseModel):
    """Non-sensitive diagnostic summary describing how conversation context was prepared.

    Intentionally excludes all message text and private student data.
    """

    model_config = ConfigDict(extra="forbid", frozen=True)

    conversation_id: str | None = None
    messages_received: StrictInt = Field(ge=0)
    messages_included: StrictInt = Field(ge=0)
    messages_excluded: StrictInt = Field(ge=0)
    excluded_message_ids: tuple[str, ...] = Field(default=())
    estimated_input_tokens: StrictInt = Field(ge=0)
    reserved_output_tokens: StrictInt = Field(ge=1)
    available_input_budget: StrictInt = Field(ge=0)
    strategy: ContextStrategy
    truncated: bool
    summary_used: bool = False
    summary_version: str | None = None
    model_id: str = Field(min_length=1, max_length=200)
    provider_id: str | None = None
    token_count_source: TokenCountSource
    is_token_count_estimated: bool


class PreparedConversationContext(BaseModel):
    """Model-ready output combining a Task 05 GenerationRequest with budget metadata."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    generation_request: GenerationRequest
    context_metadata: ContextPreparationMetadata
    budget: ContextBudgetBreakdown
