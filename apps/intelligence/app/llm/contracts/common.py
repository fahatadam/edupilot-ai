"""Shared validation primitives, JSON-safety guards, and schema constants.

Contains zero vendor SDK imports. Prevents raw SDK objects, non-finite floats,
and credential/secret keys from entering shared LLM contracts.
"""

from __future__ import annotations

import math
import re
from typing import Any

CONTRACT_SCHEMA_VERSION = "1.0"

JsonPrimitive = str | int | float | bool | None
JsonValue = JsonPrimitive | list["JsonValue"] | dict[str, "JsonValue"]

_PROVIDER_ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
_MODEL_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,199}$")
_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")

_FORBIDDEN_CREDENTIAL_KEYS = frozenset(
    {
        "api_key",
        "apikey",
        "x_api_key",
        "gemini_api_key",
        "openai_api_key",
        "anthropic_api_key",
        "secret",
        "client_secret",
        "shared_secret",
        "ai_engine_shared_secret",
        "password",
        "passwd",
        "access_token",
        "auth_token",
        "bearer_token",
        "refresh_token",
        "id_token",
        "authorization",
        "private_key",
        "credential",
        "credentials",
    }
)


def validate_provider_identifier(value: str) -> str:
    """Validate a canonical lowercase provider identifier (1-64 chars)."""
    cleaned = value.strip()
    if not _PROVIDER_ID_RE.fullmatch(cleaned):
        raise ValueError(
            "Provider identifier must be 1-64 lowercase alphanumeric, '-' or '_' characters."
        )
    return cleaned


def validate_model_identifier(value: str) -> str:
    """Validate a provider-independent model identifier (no spaces or path traversal)."""
    cleaned = value.strip()
    if not cleaned or ".." in cleaned or not _MODEL_ID_RE.fullmatch(cleaned):
        raise ValueError(
            "Model identifier must be 1-200 safe identifier characters without whitespace or '..'."
        )
    return cleaned


def validate_request_identifier(value: str) -> str:
    """Validate an optional correlation / request identifier."""
    cleaned = value.strip()
    if not _REQUEST_ID_RE.fullmatch(cleaned):
        raise ValueError(
            "Request identifier must be 1-128 alphanumeric, '.', '_', ':' or '-' characters."
        )
    return cleaned


def _normalize_key_for_secret_check(key: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", key.strip().lower()).strip("_")


def ensure_json_safe_value(value: Any, *, path: str = "value", depth: int = 0) -> JsonValue:
    """Recursively ensure a value is pure JSON-serializable (no raw SDK objects)."""
    if depth > 16:
        raise ValueError(f"{path} exceeds maximum nesting depth (16).")
    if value is None or isinstance(value, (str, bool)):
        return value
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError(f"{path} cannot contain NaN or Infinity.")
        return value
    if isinstance(value, (list, tuple)):
        return [
            ensure_json_safe_value(item, path=f"{path}[{idx}]", depth=depth + 1)
            for idx, item in enumerate(value)
        ]
    if isinstance(value, dict):
        cleaned_dict: dict[str, JsonValue] = {}
        for raw_key, item_val in value.items():
            if not isinstance(raw_key, str) or not raw_key.strip():
                raise ValueError(f"{path} keys must be non-empty strings.")
            key = raw_key.strip()
            if len(key) > 128:
                raise ValueError(f"{path} key '{key[:32]}...' exceeds 128 characters.")
            if _normalize_key_for_secret_check(key) in _FORBIDDEN_CREDENTIAL_KEYS:
                raise ValueError(f"{path} cannot include credential or secret key '{key}'.")
            cleaned_dict[key] = ensure_json_safe_value(
                item_val,
                path=f"{path}.{key}",
                depth=depth + 1,
            )
        return cleaned_dict
    raise ValueError(
        f"{path} contains non-JSON-serializable object of type '{type(value).__name__}'."
    )


def validate_safe_metadata_dict(
    raw: dict[str, Any], *, field_name: str = "metadata"
) -> dict[str, Any]:
    """Validate that a metadata mapping is JSON-safe and contains no credential keys."""
    if len(raw) > 64:
        raise ValueError(f"{field_name} cannot contain more than 64 entries.")
    validated = ensure_json_safe_value(raw, path=field_name)
    assert isinstance(validated, dict)
    return validated
