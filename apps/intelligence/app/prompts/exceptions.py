"""Standardized error hierarchy for centralized prompt and system-instruction management.

Follows the sanitized error conventions established by `app.llm.exceptions` and
FastAPI's standard `{"error": {"code", "message", "requestId"}}` envelope.
Never echoes raw student prompt content or provider credentials in error messages.
"""

from __future__ import annotations


class PromptError(Exception):
    """Base exception for sanitized prompt management, validation, and rendering errors."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "PROMPT_ERROR",
        status_code: int = 400,
        prompt_id: str | None = None,
        version: str | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.prompt_id = prompt_id
        self.version = version


class PromptNotFoundError(PromptError):
    """Raised when a requested prompt identifier is not registered."""

    def __init__(self, message: str, *, prompt_id: str | None = None) -> None:
        super().__init__(
            message,
            code="PROMPT_NOT_FOUND",
            status_code=404,
            prompt_id=prompt_id,
        )


class PromptVersionError(PromptError):
    """Raised when a requested prompt version does not exist or is not active/eligible."""

    def __init__(
        self,
        message: str,
        *,
        prompt_id: str | None = None,
        version: str | None = None,
        status_code: int = 404,
    ) -> None:
        super().__init__(
            message,
            code="PROMPT_VERSION_UNAVAILABLE",
            status_code=status_code,
            prompt_id=prompt_id,
            version=version,
        )


class PromptDefinitionError(PromptError):
    """Raised when a prompt template definition, variable spec, or config is malformed."""

    def __init__(
        self,
        message: str,
        *,
        prompt_id: str | None = None,
        version: str | None = None,
    ) -> None:
        super().__init__(
            message,
            code="INVALID_PROMPT_DEFINITION",
            status_code=500,
            prompt_id=prompt_id,
            version=version,
        )


class PromptVariableValidationError(PromptError):
    """Raised when caller-supplied prompt variables are missing, unexpected, or invalid."""

    def __init__(
        self,
        message: str,
        *,
        prompt_id: str | None = None,
        version: str | None = None,
    ) -> None:
        super().__init__(
            message,
            code="INVALID_PROMPT_VARIABLES",
            status_code=400,
            prompt_id=prompt_id,
            version=version,
        )


class PromptRenderError(PromptError):
    """Raised when template rendering fails due to malformed placeholders or missing bindings."""

    def __init__(
        self,
        message: str,
        *,
        prompt_id: str | None = None,
        version: str | None = None,
    ) -> None:
        super().__init__(
            message,
            code="PROMPT_RENDER_FAILED",
            status_code=400,
            prompt_id=prompt_id,
            version=version,
        )
