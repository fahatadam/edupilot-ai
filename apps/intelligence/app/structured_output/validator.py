"""Local JSON parsing and JSON Schema validation for structured model outputs.

Never assumes provider-native JSON mode guarantees schema correctness.
"""

from __future__ import annotations

import json
from typing import Any

from app.llm.contracts import (
    StructuredOutputFormat,
    StructuredOutputSpec,
    StructuredValidationStatus,
    validate_json_schema_definition,
    validate_parsed_against_json_schema,
)
from app.structured_output.exceptions import (
    StructuredOutputValidationError,
    StructuredSchemaError,
)


class StructuredOutputValidator:
    """Safely parses raw JSON text and validates it locally against JSON Schema."""

    def parse_json(
        self, raw_text: str, *, schema_id: str | None = None
    ) -> dict[str, Any] | list[Any]:
        """Parse non-empty raw JSON text into a dict or list without silent repair."""
        if not isinstance(raw_text, str) or not raw_text.strip():
            raise StructuredOutputValidationError(
                "Structured output response was empty.",
                schema_id=schema_id,
            )
        try:
            decoded = json.loads(raw_text)
        except json.JSONDecodeError as error:
            raise StructuredOutputValidationError(
                "Model returned malformed JSON for structured output.",
                schema_id=schema_id,
            ) from error
        if not isinstance(decoded, (dict, list)):
            raise StructuredOutputValidationError(
                "Structured output JSON root must be an object or array.",
                schema_id=schema_id,
            )
        return decoded

    def validate(
        self,
        *,
        raw_text: str,
        output_spec: StructuredOutputSpec,
        schema_id: str | None = None,
    ) -> tuple[dict[str, Any] | list[Any], StructuredValidationStatus]:
        """Parse JSON and enforce local JSON Schema validation when schema-constrained."""
        parsed = self.parse_json(raw_text, schema_id=schema_id)
        if output_spec.output_format is StructuredOutputFormat.JSON_SCHEMA:
            if not output_spec.json_schema:
                raise StructuredSchemaError(
                    "JSON_SCHEMA output_spec requires a non-empty json_schema.",
                    schema_id=schema_id,
                )
            validate_json_schema_definition(output_spec.json_schema)
            try:
                validate_parsed_against_json_schema(parsed, output_spec.json_schema)
            except ValueError as error:
                raise StructuredOutputValidationError(
                    f"Structured output failed schema validation: {error}",
                    schema_id=schema_id,
                ) from error
            return parsed, StructuredValidationStatus.VALIDATED

        return parsed, StructuredValidationStatus.PARSED_UNVALIDATED
