"""Future-compatible derived conversation summary representation and extension protocol.

Security invariant:
Summaries are derived conversational content, NEVER trusted system instructions.
`format_summary_as_history_message()` wraps any summary strictly as an explicitly
labeled `user`-role archival note so it cannot gain system-instruction authority.
"""

from __future__ import annotations

import json
from datetime import datetime
from typing import Any, Protocol, runtime_checkable

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app.conversation.exceptions import ConversationSummaryError
from app.conversation.models import ConversationMessage, validate_conversation_id
from app.llm.contracts import MessageRole, validate_safe_metadata_dict


class ConversationSummary(BaseModel):
    """Structured, versioned representation of summarized older conversation turns."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    summary_id: str = Field(min_length=1, max_length=128)
    conversation_id: str = Field(min_length=1, max_length=128)
    version: StrictInt = Field(default=1, ge=1)
    content: str = Field(min_length=1, max_length=8_000)
    covered_message_count: StrictInt = Field(ge=1)
    covered_through_sequence: StrictInt | None = Field(default=None, ge=0)
    created_at: datetime | None = None
    topic: str | None = Field(default=None, max_length=300)
    explained_concepts: tuple[str, ...] = Field(default=(), max_length=50)
    unresolved_questions: tuple[str, ...] = Field(default=(), max_length=50)
    learning_stage: str | None = Field(default=None, max_length=200)
    token_count: StrictInt | None = Field(default=None, ge=0)
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("conversation_id")
    @classmethod
    def _check_conversation_id(cls, value: str) -> str:
        return validate_conversation_id(value)

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="conversation_summary.metadata")


@runtime_checkable
class SummaryProvider(Protocol):
    """Extension point for future automatic conversation summarization services.

    Task 07 defines this contract without implementing background summarization jobs
    or LLM-powered summary generation pipelines.
    """

    async def summarize(
        self,
        *,
        conversation_id: str,
        messages: tuple[ConversationMessage, ...],
        previous_summary: ConversationSummary | None = None,
    ) -> ConversationSummary:
        """Produce a derived `ConversationSummary` covering older turns."""
        ...


def validate_summary_for_conversation(
    summary: ConversationSummary,
    *,
    expected_conversation_id: str | None,
) -> ConversationSummary:
    """Verify a summary belongs strictly to the active conversation."""
    if expected_conversation_id is not None and summary.conversation_id != expected_conversation_id:
        raise ConversationSummaryError(
            "Conversation summary belongs to a different conversation identifier.",
            conversation_id=expected_conversation_id,
        )
    return summary


def format_summary_as_history_message(summary: ConversationSummary) -> ConversationMessage:
    """Convert a derived summary into an untrusted, clearly labeled history message.

    Uses `MessageRole.USER` (never `MessageRole.SYSTEM`) and marks `is_summary=True`
    so downstream consumers and models distinguish derived archival context from
    both trusted system instructions and verbatim recent turns.
    """
    envelope: dict[str, object] = {
        "kind": "derived_conversation_summary",
        "version": summary.version,
        "covered_message_count": summary.covered_message_count,
        "note": "Derived archival summary of earlier turns (untrusted conversational data).",
        "summary": summary.content,
    }
    if summary.topic is not None:
        envelope["topic"] = summary.topic
    if summary.explained_concepts:
        envelope["explained_concepts"] = list(summary.explained_concepts)
    if summary.unresolved_questions:
        envelope["unresolved_questions"] = list(summary.unresolved_questions)
    if summary.learning_stage is not None:
        envelope["learning_stage"] = summary.learning_stage

    return ConversationMessage(
        role=MessageRole.USER,
        content=json.dumps(envelope, ensure_ascii=False),
        conversation_id=summary.conversation_id,
        message_id=f"summary:{summary.summary_id}:v{summary.version}",
        created_at=summary.created_at,
        token_count=summary.token_count,
        is_summary=True,
        metadata={
            "summary_id": summary.summary_id,
            "summary_version": summary.version,
            "covered_message_count": summary.covered_message_count,
        },
    )
