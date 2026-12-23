"""Sanitized error hierarchy for controlled AI tool calling and execution.

Aligned with FastAPI's `{"error": {"code", "message", "requestId"}}` envelope.
Never leaks secrets, stack traces, or unauthorized student data.
"""

from __future__ import annotations


class ToolError(Exception):
    """Base exception for sanitized tool registration, validation, auth, and execution errors."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "TOOL_ERROR",
        status_code: int = 400,
        tool_name: str | None = None,
        tool_call_id: str | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.tool_name = tool_name
        self.tool_call_id = tool_call_id


class ToolRegistrationError(ToolError):
    """Raised when registering an invalid or duplicate tool definition or handler."""

    def __init__(self, message: str, *, tool_name: str | None = None) -> None:
        super().__init__(
            message,
            code="INVALID_TOOL_REGISTRATION",
            status_code=500,
            tool_name=tool_name,
        )


class ToolNotFoundError(ToolError):
    """Raised when a requested tool identifier or name is not registered or disabled."""

    def __init__(
        self,
        message: str,
        *,
        tool_name: str | None = None,
        tool_call_id: str | None = None,
    ) -> None:
        super().__init__(
            message,
            code="TOOL_NOT_FOUND",
            status_code=404,
            tool_name=tool_name,
            tool_call_id=tool_call_id,
        )


class ToolValidationError(ToolError):
    """Raised when model-generated tool arguments fail schema or policy validation."""

    def __init__(
        self,
        message: str,
        *,
        tool_name: str | None = None,
        tool_call_id: str | None = None,
    ) -> None:
        super().__init__(
            message,
            code="INVALID_TOOL_ARGUMENTS",
            status_code=400,
            tool_name=tool_name,
            tool_call_id=tool_call_id,
        )


class ToolAuthorizationError(ToolError):
    """Raised when an authenticated context lacks permission to execute a tool."""

    def __init__(
        self,
        message: str,
        *,
        tool_name: str | None = None,
        tool_call_id: str | None = None,
    ) -> None:
        super().__init__(
            message,
            code="TOOL_AUTHORIZATION_DENIED",
            status_code=403,
            tool_name=tool_name,
            tool_call_id=tool_call_id,
        )


class ToolApprovalRequiredError(ToolError):
    """Raised when a sensitive operation requires explicit user/application approval."""

    def __init__(
        self,
        message: str,
        *,
        tool_name: str | None = None,
        tool_call_id: str | None = None,
    ) -> None:
        super().__init__(
            message,
            code="TOOL_APPROVAL_REQUIRED",
            status_code=409,
            tool_name=tool_name,
            tool_call_id=tool_call_id,
        )


class ToolExecutionError(ToolError):
    """Raised when an approved, authorized tool handler fails or is duplicated."""

    def __init__(
        self,
        message: str,
        *,
        tool_name: str | None = None,
        tool_call_id: str | None = None,
        status_code: int = 500,
    ) -> None:
        super().__init__(
            message,
            code="TOOL_EXECUTION_FAILED",
            status_code=status_code,
            tool_name=tool_name,
            tool_call_id=tool_call_id,
        )


class ToolLoopLimitError(ToolError):
    """Raised when a model-tool interaction exceeds configured cycle or call bounds."""

    def __init__(self, message: str) -> None:
        super().__init__(
            message,
            code="TOOL_LOOP_LIMIT_EXCEEDED",
            status_code=400,
        )
