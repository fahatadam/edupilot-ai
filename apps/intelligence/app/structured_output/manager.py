"""Centralized StructuredOutputManager coordinating schema reuse, generation, and validation.

Contains zero vendor SDK imports; delegates all model calls through `LLMManager`.
"""

from __future__ import annotations

from app.llm.contracts import (
    GenerationRequest,
    StructuredOutputFormat,
    StructuredOutputSpec,
)
from app.llm.manager import LLMManager
from app.structured_output.exceptions import StructuredSchemaError
from app.structured_output.models import RegisteredOutputSchema, ValidatedStructuredResult
from app.structured_output.validator import StructuredOutputValidator


class StructuredOutputManager:
    """Manages reusable structured output schemas and validates LLMManager responses locally."""

    def __init__(self, *, validator: StructuredOutputValidator | None = None) -> None:
        self._schemas: dict[str, RegisteredOutputSchema] = {}
        self._validator = validator if validator is not None else StructuredOutputValidator()

    def register_schema(self, schema: RegisteredOutputSchema) -> RegisteredOutputSchema:
        if schema.schema_id in self._schemas:
            raise StructuredSchemaError(
                f"Structured schema '{schema.schema_id}' is already registered.",
                schema_id=schema.schema_id,
                status_code=500,
            )
        self._schemas[schema.schema_id] = schema
        return schema

    def get_schema(self, schema_id: str) -> RegisteredOutputSchema:
        cleaned = schema_id.strip()
        found = self._schemas.get(cleaned)
        if found is None:
            raise StructuredSchemaError(
                f"Structured schema '{cleaned}' is not registered.",
                schema_id=cleaned,
                status_code=404,
            )
        return found

    def list_schema_ids(self) -> tuple[str, ...]:
        return tuple(self._schemas.keys())

    async def generate(
        self,
        llm_manager: LLMManager,
        request: GenerationRequest,
        *,
        schema_id: str | None = None,
        output_spec: StructuredOutputSpec | None = None,
        provider_id: str | None = None,
    ) -> ValidatedStructuredResult:
        """Generate structured JSON via LLMManager and validate locally against the schema."""
        resolved_schema_id: str | None = schema_id
        active_spec: StructuredOutputSpec
        if schema_id is not None:
            registered = self.get_schema(schema_id)
            active_spec = registered.to_output_spec()
        elif output_spec is not None:
            active_spec = output_spec
        elif request.structured_output is not None:
            active_spec = request.structured_output
        else:
            active_spec = StructuredOutputSpec(output_format=StructuredOutputFormat.JSON_OBJECT)

        response = await llm_manager.generate_structured(
            request,
            output_spec=active_spec,
            provider_id=provider_id,
        )
        validated_data, validation_status = self._validator.validate(
            raw_text=response.raw_text,
            output_spec=active_spec,
            schema_id=resolved_schema_id,
        )
        return ValidatedStructuredResult(
            schema_id=resolved_schema_id,
            schema_name=active_spec.schema_name or response.schema_name,
            data=validated_data,
            raw_text=response.raw_text,
            provider=response.provider,
            model=response.model,
            finish_reason=response.finish_reason,
            validation_status=validation_status,
            usage=response.usage,
            request_id=response.request_id,
            latency_ms=response.latency_ms,
        )
