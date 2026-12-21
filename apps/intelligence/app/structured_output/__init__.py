"""Provider-independent Structured JSON Output validation and management (Task 09)."""

from app.structured_output.dependencies import (
    build_structured_output_manager,
    get_structured_output_manager,
)
from app.structured_output.exceptions import (
    StructuredOutputError,
    StructuredOutputValidationError,
    StructuredSchemaError,
)
from app.structured_output.manager import StructuredOutputManager
from app.structured_output.models import RegisteredOutputSchema, ValidatedStructuredResult
from app.structured_output.validator import StructuredOutputValidator

__all__ = [
    "RegisteredOutputSchema",
    "StructuredOutputError",
    "StructuredOutputManager",
    "StructuredOutputValidationError",
    "StructuredOutputValidator",
    "StructuredSchemaError",
    "ValidatedStructuredResult",
    "build_structured_output_manager",
    "get_structured_output_manager",
]
