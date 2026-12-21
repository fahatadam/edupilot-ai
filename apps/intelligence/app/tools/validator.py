"""Independent schema and complexity validation for model-generated tool calls."""

from __future__ import annotations

import json
from typing import Any

from app.llm.contracts import (
    ToolCallRequest,
    ensure_json_safe_value,
    validate_parsed_against_json_schema,
)
from app.tools.exceptions import ToolNotFoundError, ToolValidationError
from app.tools.models import ToolDefinition
from app.tools.registry import ToolRegistry

_MAX_ARGUMENT_JSON_BYTES = 32_768


class ToolArgumentValidator:
    """Validates model-generated tool names, availability, and JSON Schema arguments."""

    def __init__(self, *, max_argument_bytes: int = _MAX_ARGUMENT_JSON_BYTES) -> None:
        self._max_argument_bytes = max_argument_bytes

    def validate_call(
        self,
        call: ToolCallRequest,
        *,
        registry: ToolRegistry,
        feature: str | None = None,
    ) -> tuple[ToolDefinition, dict[str, Any]]:
        """Validate tool registration, feature availability, size bounds, and schema."""
        if not registry.is_registered(call.tool_name):
            raise ToolNotFoundError(
                f"Requested tool '{call.tool_name}' is not registered.",
                tool_name=call.tool_name,
                tool_call_id=call.tool_call_id,
            )

        definition = registry.get_by_name(call.tool_name)
        if not definition.enabled:
            raise ToolNotFoundError(
                f"Requested tool '{definition.name}' is currently disabled.",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
            )
        if definition.allowed_features and (
            feature is None or feature not in definition.allowed_features
        ):
            raise ToolValidationError(
                f"Tool '{definition.name}' is not permitted for feature '{feature}'.",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
            )

        try:
            safe_args = ensure_json_safe_value(call.arguments, path="tool_call.arguments")
        except ValueError as error:
            raise ToolValidationError(
                f"Invalid tool arguments for '{definition.name}': {error}",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
            ) from error

        if not isinstance(safe_args, dict):
            raise ToolValidationError(
                f"Arguments for tool '{definition.name}' must be a JSON object.",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
            )

        encoded_size = len(json.dumps(safe_args, ensure_ascii=False).encode("utf-8"))
        if encoded_size > self._max_argument_bytes:
            raise ToolValidationError(
                f"Arguments for tool '{definition.name}' exceed maximum size "
                f"({self._max_argument_bytes} bytes).",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
            )

        effective_schema = dict(definition.parameters_schema)
        if (
            not definition.allow_additional_properties
            and "additionalProperties" not in effective_schema
        ):
            effective_schema["additionalProperties"] = False

        try:
            validate_parsed_against_json_schema(
                safe_args,
                effective_schema,
                path=f"$.{definition.name}",
            )
        except ValueError as error:
            raise ToolValidationError(
                f"Arguments for tool '{definition.name}' failed schema validation: {error}",
                tool_name=definition.name,
                tool_call_id=call.tool_call_id,
            ) from error

        return definition, dict(safe_args)
