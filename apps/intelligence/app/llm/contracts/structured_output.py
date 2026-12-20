"""Provider-independent structured output request and response contracts."""

from __future__ import annotations

import json
import re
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

from app.llm.contracts.common import (
    ensure_json_safe_value,
    validate_model_identifier,
    validate_provider_identifier,
    validate_request_identifier,
    validate_safe_metadata_dict,
)
from app.llm.contracts.enums import (
    FinishReason,
    StructuredOutputFormat,
    StructuredValidationStatus,
)
from app.llm.contracts.usage import TokenUsage

_SCHEMA_NAME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_-]{0,119}$")
_VALID_JSON_SCHEMA_TYPES = frozenset(
    {"object", "array", "string", "number", "integer", "boolean", "null"}
)


def validate_json_schema_definition(
    schema: dict[str, Any],
    *,
    path: str = "json_schema",
    depth: int = 0,
) -> dict[str, Any]:
    """Validate that a JSON Schema dictionary is well-formed and JSON-serializable."""
    if not isinstance(schema, dict):
        raise ValueError(f"{path} must be a JSON Schema dictionary.")  # noqa: TRY004
    if depth == 0:
        if not schema:
            raise ValueError("json_schema cannot be an empty dictionary.")
        ensure_json_safe_value(schema, path=path)
    if depth > 16:
        raise ValueError(f"{path} exceeds maximum JSON Schema nesting depth (16).")

    if "type" in schema:
        schema_type = schema["type"]
        if isinstance(schema_type, str):
            if schema_type not in _VALID_JSON_SCHEMA_TYPES:
                raise ValueError(f"{path}.type '{schema_type}' is not a valid JSON Schema type.")
        elif isinstance(schema_type, list) and schema_type:
            for entry in schema_type:
                if not isinstance(entry, str) or entry not in _VALID_JSON_SCHEMA_TYPES:
                    raise ValueError(f"{path}.type contains invalid JSON Schema type '{entry}'.")
        else:
            raise ValueError(f"{path}.type must be a valid JSON Schema type string or list.")

    if "properties" in schema:
        props = schema["properties"]
        if not isinstance(props, dict):
            raise ValueError(f"{path}.properties must be a dictionary.")
        for prop_name, sub_schema in props.items():
            if not isinstance(prop_name, str) or not prop_name.strip():
                raise ValueError(f"{path}.properties keys must be non-empty strings.")
            if not isinstance(sub_schema, dict):
                raise ValueError(  # noqa: TRY004
                    f"{path}.properties.{prop_name} must be a dictionary schema."
                )
            validate_json_schema_definition(
                sub_schema,
                path=f"{path}.properties.{prop_name}",
                depth=depth + 1,
            )

    if "required" in schema:
        req = schema["required"]
        if (
            not isinstance(req, list)
            or any(not isinstance(item, str) or not item.strip() for item in req)
            or len(set(req)) != len(req)
        ):
            raise ValueError(f"{path}.required must be a list of unique non-empty field names.")

    if "items" in schema:
        items = schema["items"]
        if isinstance(items, dict):
            validate_json_schema_definition(items, path=f"{path}.items", depth=depth + 1)
        elif isinstance(items, list) and items:
            for idx, item_schema in enumerate(items):
                if not isinstance(item_schema, dict):
                    raise ValueError(  # noqa: TRY004
                        f"{path}.items[{idx}] must be a dictionary schema."
                    )
                validate_json_schema_definition(
                    item_schema,
                    path=f"{path}.items[{idx}]",
                    depth=depth + 1,
                )
        else:
            raise ValueError(f"{path}.items must be a schema dictionary or non-empty schema list.")

    if "additionalProperties" in schema:
        add_props = schema["additionalProperties"]
        if isinstance(add_props, dict):
            validate_json_schema_definition(
                add_props,
                path=f"{path}.additionalProperties",
                depth=depth + 1,
            )
        elif not isinstance(add_props, bool):
            raise ValueError(f"{path}.additionalProperties must be a boolean or dictionary schema.")

    if "enum" in schema:
        enum_vals = schema["enum"]
        if not isinstance(enum_vals, list) or len(enum_vals) == 0:
            raise ValueError(f"{path}.enum must be a non-empty list.")

    return schema


def _matches_json_type(value: Any, expected_type: str) -> bool:
    if expected_type == "null":
        return value is None
    if expected_type == "boolean":
        return isinstance(value, bool)
    if expected_type == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if expected_type == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if expected_type == "string":
        return isinstance(value, str)
    if expected_type == "array":
        return isinstance(value, list)
    if expected_type == "object":
        return isinstance(value, dict)
    return False


def validate_parsed_against_json_schema(
    value: Any,
    schema: dict[str, Any],
    *,
    path: str = "$",
) -> None:
    """Validate parsed JSON data against core JSON Schema structural rules."""
    if "type" in schema:
        expected = schema["type"]
        allowed = [expected] if isinstance(expected, str) else list(expected)
        if not any(_matches_json_type(value, t) for t in allowed):
            raise ValueError(
                f"Structured output at '{path}' failed type check: expected {allowed}, "
                f"got {type(value).__name__}."
            )

    if "enum" in schema and value not in schema["enum"]:
        raise ValueError(f"Structured output at '{path}' does not match allowed enum values.")

    if isinstance(value, dict):
        for req_key in schema.get("required", []):
            if req_key not in value:
                raise ValueError(
                    f"Structured output at '{path}' is missing required field '{req_key}'."
                )
        props = schema.get("properties")
        if isinstance(props, dict):
            if schema.get("additionalProperties") is False:
                unexpected = set(value.keys()) - set(props.keys())
                if unexpected:
                    raise ValueError(
                        f"Structured output at '{path}' contains unexpected keys: "
                        f"{sorted(unexpected)}."
                    )
            for key, sub_schema in props.items():
                if key in value and isinstance(sub_schema, dict):
                    validate_parsed_against_json_schema(
                        value[key],
                        sub_schema,
                        path=f"{path}.{key}",
                    )

    if isinstance(value, list) and isinstance(schema.get("items"), dict):
        item_schema = schema["items"]
        for idx, item in enumerate(value):
            validate_parsed_against_json_schema(item, item_schema, path=f"{path}[{idx}]")


class StructuredOutputSpec(BaseModel):
    """Describes the structured JSON payload expected from generate_structured()."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    output_format: StructuredOutputFormat = StructuredOutputFormat.JSON_OBJECT
    schema_name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, min_length=1, max_length=1_000)
    json_schema: dict[str, Any] | None = None
    strict: bool = True

    @field_validator("schema_name")
    @classmethod
    def _check_schema_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not _SCHEMA_NAME_RE.fullmatch(value):
            raise ValueError(
                "schema_name must start with a letter and contain only alphanumeric, '-' or '_'."
            )
        return value

    @field_validator("json_schema")
    @classmethod
    def _check_json_schema(cls, value: dict[str, Any] | None) -> dict[str, Any] | None:
        if value is None:
            return None
        return validate_json_schema_definition(value)

    @model_validator(mode="after")
    def _check_format_consistency(self) -> StructuredOutputSpec:
        if (
            self.output_format is StructuredOutputFormat.JSON_OBJECT
            and self.json_schema is not None
        ):
            raise ValueError(
                "json_schema cannot be supplied when output_format is 'json_object'; "
                "use output_format='json_schema'."
            )
        return self


class StructuredOutputResponse(BaseModel):
    """Normalized structured response decoupled from vendor SDK response types."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    raw_text: str = Field(min_length=1)
    parsed: dict[str, Any] | list[Any]
    provider: str = Field(min_length=1, max_length=64)
    model: str = Field(min_length=1, max_length=200)
    output_format: StructuredOutputFormat
    finish_reason: FinishReason = FinishReason.UNKNOWN
    usage: TokenUsage | None = None
    validation_status: StructuredValidationStatus = StructuredValidationStatus.PARSED_UNVALIDATED
    schema_name: str | None = Field(default=None, min_length=1, max_length=120)
    request_id: str | None = Field(default=None, min_length=1, max_length=128)
    latency_ms: StrictFloat | StrictInt | None = Field(
        default=None,
        ge=0.0,
        allow_inf_nan=False,
    )
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("provider")
    @classmethod
    def _check_provider(cls, value: str) -> str:
        return validate_provider_identifier(value)

    @field_validator("model")
    @classmethod
    def _check_model(cls, value: str) -> str:
        return validate_model_identifier(value)

    @field_validator("request_id")
    @classmethod
    def _check_request_id(cls, value: str | None) -> str | None:
        return validate_request_identifier(value) if value is not None else None

    @field_validator("metadata")
    @classmethod
    def _check_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        return validate_safe_metadata_dict(value, field_name="structured_response.metadata")

    @model_validator(mode="after")
    def _verify_json_integrity(self) -> StructuredOutputResponse:
        ensure_json_safe_value(self.parsed, path="parsed")
        try:
            decoded = json.loads(self.raw_text)
        except json.JSONDecodeError as error:
            raise ValueError("StructuredOutputResponse.raw_text must be valid JSON.") from error
        if not isinstance(decoded, (dict, list)):
            raise ValueError(  # noqa: TRY004
                "StructuredOutputResponse.raw_text must decode to an object or array."
            )
        if decoded != self.parsed:
            raise ValueError(
                "StructuredOutputResponse.parsed does not match decoded raw_text payload."
            )
        return self
