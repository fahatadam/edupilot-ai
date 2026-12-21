"""Sanitized error hierarchy for Conversation History and Context Management.

Follows the error envelope conventions established by `app.llm.exceptions`,
`app.prompts.exceptions`, and FastAPI's `{"error": {"code", "message", "requestId"}}`.
Never echoes student conversation content, raw prompts, or credentials.
"""

from __future__ import annotations


class ConversationError(Exception):
    """Base exception for sanitized conversation-context validation and preparation errors."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "CONVERSATION_ERROR",
        status_code: int = 400,
        conversation_id: str | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.conversation_id = conversation_id


class ConversationIdentifierError(ConversationError):
    """Raised when a conversation identifier is malformed or missing where required."""

    def __init__(self, message: str, *, conversation_id: str | None = None) -> None:
        super().__init__(
            message,
            code="INVALID_CONVERSATION_ID",
            status_code=400,
            conversation_id=conversation_id,
        )


class ConversationMessageError(ConversationError):
    """Raised when a conversation message fails structure, role, or boundary validation."""

    def __init__(self, message: str, *, conversation_id: str | None = None) -> None:
        super().__init__(
            message,
            code="INVALID_CONVERSATION_MESSAGE",
            status_code=400,
            conversation_id=conversation_id,
        )


class ConversationOrderError(ConversationError):
    """Raised when conversation ordering is ambiguous, duplicated, or inconsistent."""

    def __init__(self, message: str, *, conversation_id: str | None = None) -> None:
        super().__init__(
            message,
            code="INVALID_CONVERSATION_ORDER",
            status_code=400,
            conversation_id=conversation_id,
        )


class ConversationBudgetError(ConversationError):
    """Raised when model context-window configuration or token budget policy is invalid."""

    def __init__(self, message: str, *, conversation_id: str | None = None) -> None:
        super().__init__(
            message,
            code="INVALID_CONTEXT_BUDGET",
            status_code=400,
            conversation_id=conversation_id,
        )


class ConversationTokenLimitExceededError(ConversationError):
    """Raised when the current user message alone exceeds the available input token budget."""

    def __init__(self, message: str, *, conversation_id: str | None = None) -> None:
        super().__init__(
            message,
            code="CONTEXT_TOKEN_LIMIT_EXCEEDED",
            status_code=400,
            conversation_id=conversation_id,
        )


class ConversationSummaryError(ConversationError):
    """Raised when a conversation summary representation is invalid or mismatched."""

    def __init__(self, message: str, *, conversation_id: str | None = None) -> None:
        super().__init__(
            message,
            code="INVALID_CONVERSATION_SUMMARY",
            status_code=400,
            conversation_id=conversation_id,
        )


class ConversationContextError(ConversationError):
    """Raised when preparing a model-ready GenerationRequest fails contract checks."""

    def __init__(self, message: str, *, conversation_id: str | None = None) -> None:
        super().__init__(
            message,
            code="CONTEXT_PREPARATION_FAILED",
            status_code=400,
            conversation_id=conversation_id,
        )
