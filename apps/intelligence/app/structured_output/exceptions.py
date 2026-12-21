"""Sanitized error hierarchy for Structured JSON Output generation and validation."""

from __future__ import annotations


class StructuredOutputError(Exception):
    """Base exception for structured-output schema and validation errors."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "STRUCTURED_OUTPUT_ERROR",
        status_code: int = 400,
        schema_id: str | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.schema_id = schema_id


class StructuredSchemaError(StructuredOutputError):
    """Raised when registering, resolving, or defining a structured JSON schema fails."""

    def __init__(
        self,
        message: str,
        *,
        schema_id: str | None = None,
        status_code: int = 400,
    ) -> None:
        super().__init__(
            message,
            code="INVALID_STRUCTURED_SCHEMA",
            status_code=status_code,
            schema_id=schema_id,
        )


class StructuredOutputValidationError(StructuredOutputError):
    """Raised when model-generated JSON fails parsing or local JSON Schema validation."""

    def __init__(self, message: str, *, schema_id: str | None = None) -> None:
        super().__init__(
            message,
            code="STRUCTURED_OUTPUT_VALIDATION_FAILED",
            status_code=502,
            schema_id=schema_id,
        )
