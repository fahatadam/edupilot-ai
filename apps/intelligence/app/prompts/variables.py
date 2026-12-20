"""Structured prompt variable specifications and strict runtime validation.

Enforces data types, numeric/length/enum/pattern constraints, default values,
and trusted-vs-untrusted variable separation before template rendering.
"""

from __future__ import annotations

import json
import math
import re
from collections.abc import Mapping, Sequence
from enum import StrEnum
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

from app.llm.contracts.common import ensure_json_safe_value
from app.prompts.exceptions import PromptDefinitionError, PromptVariableValidationError

_VARIABLE_NAME_RE = re.compile(r"^[a-z][a-z0-9_]{0,63}$")
_RESERVED_VARIABLE_NAMES = frozenset(
    {
        "prompt_id",
        "version",
        "system_instruction",
        "api_key",
        "gemini_api_key",
        "openai_api_key",
        "secret",
        "shared_secret",
        "password",
        "authorization",
        "bearer_token",
    }
)

FiniteBound = StrictFloat | StrictInt
AllowedScalar = str | StrictInt | StrictFloat | bool


class PromptVariableType(StrEnum):
    """Supported data types for declared prompt variables."""

    STRING = "string"
    INTEGER = "integer"
    NUMBER = "number"
    BOOLEAN = "boolean"
    STRING_LIST = "string_list"
    JSON_OBJECT = "json_object"


class PromptVariableSpec(BaseModel):
    """Declarative specification for a single variable accepted by a PromptTemplate."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=64)
    var_type: PromptVariableType = PromptVariableType.STRING
    required: bool = True
    description: str = Field(min_length=1, max_length=500)
    default: Any = None
    allow_in_system_instruction: bool = False
    min_length: StrictInt | None = Field(default=None, ge=0)
    max_length: StrictInt | None = Field(default=None, ge=1, le=100_000)
    min_value: FiniteBound | None = Field(default=None, allow_inf_nan=False)
    max_value: FiniteBound | None = Field(default=None, allow_inf_nan=False)
    allowed_values: tuple[AllowedScalar, ...] | None = None
    pattern: str | None = Field(default=None, min_length=1, max_length=500)

    @field_validator("name")
    @classmethod
    def _check_name(cls, value: str) -> str:
        if not _VARIABLE_NAME_RE.fullmatch(value):
            raise ValueError(
                "Variable name must match '^[a-z][a-z0-9_]{0,63}$' (lowercase snake_case)."
            )
        if value in _RESERVED_VARIABLE_NAMES:
            raise ValueError(f"Variable name '{value}' is reserved for security/configuration.")
        return value

    @field_validator("pattern")
    @classmethod
    def _check_pattern(cls, value: str | None) -> str | None:
        if value is None:
            return None
        try:
            re.compile(value)
        except re.error as error:
            raise ValueError(f"Invalid variable regex pattern: {error}") from error
        return value

    @model_validator(mode="after")
    def _check_spec_consistency(self) -> PromptVariableSpec:
        if self.required and self.default is not None:
            raise ValueError(
                f"Variable '{self.name}' cannot be marked required=True while defining a default."
            )
        if (
            self.min_length is not None
            and self.max_length is not None
            and self.min_length > self.max_length
        ):
            raise ValueError(f"Variable '{self.name}': min_length cannot exceed max_length.")
        if (
            self.min_value is not None
            and self.max_value is not None
            and self.min_value > self.max_value
        ):
            raise ValueError(f"Variable '{self.name}': min_value cannot exceed max_value.")
        if self.allowed_values is not None and len(self.allowed_values) == 0:
            raise ValueError(f"Variable '{self.name}': allowed_values cannot be empty.")
        if (
            self.allow_in_system_instruction
            and self.var_type is PromptVariableType.STRING
            and self.allowed_values is None
            and self.pattern is None
        ):
            raise ValueError(
                f"System-instruction string variable '{self.name}' must define "
                "'allowed_values' or 'pattern' to prevent arbitrary instruction injection."
            )
        if self.default is not None:
            validate_single_variable_value(self, self.default)
        return self


def validate_single_variable_value(
    spec: PromptVariableSpec,
    raw_value: Any,
    *,
    prompt_id: str | None = None,
    version: str | None = None,
) -> str:
    """Validate one variable value against its spec and format it deterministically as text."""
    vtype = spec.var_type

    if vtype is PromptVariableType.STRING:
        if not isinstance(raw_value, str):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' expects a string value.",
                prompt_id=prompt_id,
                version=version,
            )
        if spec.min_length is not None and len(raw_value) < spec.min_length:
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' length is below minimum ({spec.min_length}).",
                prompt_id=prompt_id,
                version=version,
            )
        if spec.max_length is not None and len(raw_value) > spec.max_length:
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' length exceeds maximum ({spec.max_length}).",
                prompt_id=prompt_id,
                version=version,
            )
        if spec.pattern is not None and not re.fullmatch(spec.pattern, raw_value):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' does not match required pattern.",
                prompt_id=prompt_id,
                version=version,
            )
        if spec.allowed_values is not None and raw_value not in spec.allowed_values:
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' value is not in allowed_values.",
                prompt_id=prompt_id,
                version=version,
            )
        return raw_value

    if vtype is PromptVariableType.INTEGER:
        if isinstance(raw_value, bool) or not isinstance(raw_value, int):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' expects an integer value.",
                prompt_id=prompt_id,
                version=version,
            )
        _check_numeric_bounds(spec, raw_value, prompt_id=prompt_id, version=version)
        return str(raw_value)

    if vtype is PromptVariableType.NUMBER:
        if isinstance(raw_value, bool) or not isinstance(raw_value, (int, float)):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' expects a numeric value.",
                prompt_id=prompt_id,
                version=version,
            )
        if not math.isfinite(float(raw_value)):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' must be a finite number.",
                prompt_id=prompt_id,
                version=version,
            )
        _check_numeric_bounds(spec, raw_value, prompt_id=prompt_id, version=version)
        return str(raw_value)

    if vtype is PromptVariableType.BOOLEAN:
        if not isinstance(raw_value, bool):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' expects a boolean value.",
                prompt_id=prompt_id,
                version=version,
            )
        if spec.allowed_values is not None and raw_value not in spec.allowed_values:
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' value is not in allowed_values.",
                prompt_id=prompt_id,
                version=version,
            )
        return "true" if raw_value else "false"

    if vtype is PromptVariableType.STRING_LIST:
        if isinstance(raw_value, (str, bytes)) or not isinstance(raw_value, Sequence):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' expects a list/tuple of strings.",
                prompt_id=prompt_id,
                version=version,
            )
        items = list(raw_value)
        if spec.min_length is not None and len(items) < spec.min_length:
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' requires at least {spec.min_length} items.",
                prompt_id=prompt_id,
                version=version,
            )
        if spec.max_length is not None and len(items) > spec.max_length:
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' exceeds maximum of {spec.max_length} items.",
                prompt_id=prompt_id,
                version=version,
            )
        if any(not isinstance(entry, str) or not entry.strip() for entry in items):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' items must be non-empty strings.",
                prompt_id=prompt_id,
                version=version,
            )
        return json.dumps(items, ensure_ascii=False)

    if vtype is PromptVariableType.JSON_OBJECT:
        if not isinstance(raw_value, dict):
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' expects a JSON-compatible dictionary.",
                prompt_id=prompt_id,
                version=version,
            )
        try:
            safe_obj = ensure_json_safe_value(raw_value, path=f"variable.{spec.name}")
        except ValueError as error:
            raise PromptVariableValidationError(
                f"Variable '{spec.name}' contains invalid or restricted JSON data: {error}",
                prompt_id=prompt_id,
                version=version,
            ) from error
        return json.dumps(safe_obj, ensure_ascii=False, sort_keys=True)

    raise PromptDefinitionError(  # pragma: no cover - defensive enum guard
        f"Unsupported PromptVariableType '{vtype}'.",
        prompt_id=prompt_id,
        version=version,
    )


def _check_numeric_bounds(
    spec: PromptVariableSpec,
    numeric_value: float,
    *,
    prompt_id: str | None,
    version: str | None,
) -> None:
    if spec.min_value is not None and numeric_value < spec.min_value:
        raise PromptVariableValidationError(
            f"Variable '{spec.name}' is below minimum value ({spec.min_value}).",
            prompt_id=prompt_id,
            version=version,
        )
    if spec.max_value is not None and numeric_value > spec.max_value:
        raise PromptVariableValidationError(
            f"Variable '{spec.name}' exceeds maximum value ({spec.max_value}).",
            prompt_id=prompt_id,
            version=version,
        )
    if spec.allowed_values is not None and not any(
        not isinstance(allowed, bool) and allowed == numeric_value
        for allowed in spec.allowed_values
    ):
        raise PromptVariableValidationError(
            f"Variable '{spec.name}' value is not in allowed_values.",
            prompt_id=prompt_id,
            version=version,
        )


def resolve_and_validate_variables(
    specs: tuple[PromptVariableSpec, ...],
    *,
    variables: Mapping[str, Any] | None = None,
    trusted_variables: Mapping[str, Any] | None = None,
    allow_extra_variables: bool = False,
    prompt_id: str | None = None,
    version: str | None = None,
) -> tuple[dict[str, str], dict[str, str]]:
    """Validate untrusted user variables and trusted system variables separately.

    Returns `(rendered_user_bindings, rendered_system_bindings)`. Untrusted `variables`
    can never populate or override a variable marked `allow_in_system_instruction=True`.
    """
    user_input = dict(variables) if variables is not None else {}
    trusted_input = dict(trusted_variables) if trusted_variables is not None else {}

    spec_by_name = {spec.name: spec for spec in specs}
    trusted_names = {spec.name for spec in specs if spec.allow_in_system_instruction}
    untrusted_names = {spec.name for spec in specs if not spec.allow_in_system_instruction}

    # Prevent untrusted caller payload from attempting to override trusted system variables.
    attempted_system_override = sorted(set(user_input.keys()) & trusted_names)
    if attempted_system_override:
        raise PromptVariableValidationError(
            f"Untrusted variables cannot set trusted system variable(s): "
            f"{', '.join(attempted_system_override)}.",
            prompt_id=prompt_id,
            version=version,
        )

    # Prevent trusted_variables from supplying untrusted user-only variables ambiguously.
    misplaced_trusted = sorted(set(trusted_input.keys()) - trusted_names)
    if misplaced_trusted:
        raise PromptVariableValidationError(
            f"Unexpected trusted_variables key(s): {', '.join(misplaced_trusted)}.",
            prompt_id=prompt_id,
            version=version,
        )

    if not allow_extra_variables:
        unexpected = sorted(set(user_input.keys()) - untrusted_names)
        if unexpected:
            raise PromptVariableValidationError(
                f"Unexpected prompt variable(s): {', '.join(unexpected)}.",
                prompt_id=prompt_id,
                version=version,
            )

    user_bindings: dict[str, str] = {}
    system_bindings: dict[str, str] = {}

    for name, spec in spec_by_name.items():
        source = trusted_input if spec.allow_in_system_instruction else user_input
        target = system_bindings if spec.allow_in_system_instruction else user_bindings

        if name in source and source[name] is not None:
            formatted = validate_single_variable_value(
                spec,
                source[name],
                prompt_id=prompt_id,
                version=version,
            )
            target[name] = formatted
            if spec.allow_in_system_instruction:
                # Trusted variables may also be referenced inside user_template safely.
                user_bindings[name] = formatted
        elif spec.required:
            raise PromptVariableValidationError(
                f"Missing required prompt variable '{name}'.",
                prompt_id=prompt_id,
                version=version,
            )
        elif spec.default is not None:
            formatted_default = validate_single_variable_value(
                spec,
                spec.default,
                prompt_id=prompt_id,
                version=version,
            )
            target[name] = formatted_default
            if spec.allow_in_system_instruction:
                user_bindings[name] = formatted_default
        else:
            target[name] = ""
            if spec.allow_in_system_instruction:
                user_bindings[name] = ""

    return user_bindings, system_bindings
