"""Pure translation between standardized LLM contracts and google-genai SDK types."""

from __future__ import annotations

import json
import uuid
from collections.abc import Mapping
from typing import Any

from google.genai import errors, types

from app.llm.contracts import (
    FinishReason,
    GenerationRequest,
    GenerationResponse,
    MessageRole,
    ResponseFormatType,
    StreamEvent,
    StreamEventType,
    StructuredOutputFormat,
    StructuredOutputResponse,
    StructuredOutputSpec,
    StructuredValidationStatus,
    TokenUsage,
    ToolCallRequest,
    ToolChoiceMode,
    validate_parsed_against_json_schema,
)
from app.llm.exceptions import (
    InvalidGenerationRequestError,
    InvalidProviderResponseError,
    ProviderAuthenticationError,
    ProviderError,
    ProviderExecutionError,
    ProviderRateLimitError,
    ProviderTimeoutError,
)
from app.llm.providers.gemini.capabilities import GEMINI_PROVIDER_ID

_SAFETY_FINISH_REASONS = frozenset(
    {
        "SAFETY",
        "RECITATION",
        "BLOCKLIST",
        "PROHIBITED_CONTENT",
        "SPII",
        "IMAGE_SAFETY",
        "IMAGE_PROHIBITED_CONTENT",
        "IMAGE_RECITATION",
        "MODEL_ARMOR",
    }
)


def map_finish_reason(raw_reason: object) -> FinishReason:
    """Translate a Gemini FinishReason enum or string into the shared FinishReason."""
    if raw_reason is None:
        return FinishReason.UNKNOWN
    name = getattr(raw_reason, "name", str(raw_reason)).upper()
    if name == "STOP":
        return FinishReason.STOP
    if name == "MAX_TOKENS":
        return FinishReason.LENGTH
    if name in _SAFETY_FINISH_REASONS:
        return FinishReason.SAFETY
    if name in ("MALFORMED_FUNCTION_CALL", "UNEXPECTED_TOOL_CALL", "TOO_MANY_TOOL_CALLS"):
        return FinishReason.TOOL_CALL
    if name == "MALFORMED_RESPONSE":
        return FinishReason.ERROR
    if name in ("OTHER", "PAUSE"):
        return FinishReason.OTHER
    return FinishReason.UNKNOWN


def map_usage_metadata(usage: object) -> TokenUsage | None:
    """Normalize Gemini GenerateContentResponseUsageMetadata when available."""
    if usage is None:
        return None
    prompt = _safe_usage_count(_read_usage_value(usage, "prompt_token_count"))
    completion = _safe_usage_count(_read_usage_value(usage, "candidates_token_count"))
    total = _safe_usage_count(_read_usage_value(usage, "total_token_count"))
    cached = _safe_usage_count(_read_usage_value(usage, "cached_content_token_count"))
    reasoning = _safe_usage_count(_read_usage_value(usage, "thoughts_token_count"))
    tool_use_prompt = _safe_usage_count(_read_usage_value(usage, "tool_use_prompt_token_count"))
    if all(
        value is None for value in (prompt, completion, total, cached, reasoning, tool_use_prompt)
    ):
        return None

    # Preserve provider-reported values while dropping internally contradictory fields
    # instead of crashing an otherwise successful model response.
    if cached is not None and prompt is not None and cached > prompt:
        cached = None
    if (
        total is not None
        and (prompt is not None or completion is not None)
        and total < (prompt or 0) + (completion or 0)
    ):
        total = None
    return TokenUsage(
        prompt_tokens=prompt,
        completion_tokens=completion,
        total_tokens=total,
        cached_tokens=cached,
        reasoning_tokens=reasoning,
        tool_use_prompt_tokens=tool_use_prompt,
    )


def _safe_usage_count(value: object) -> int | None:
    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
        return value
    return None


def _read_usage_value(usage: object, field: str) -> object:
    if isinstance(usage, Mapping):
        return usage.get(field)
    return getattr(usage, field, None)


def build_contents(request: GenerationRequest) -> list[types.Content]:
    """Translate conversation history and current user prompt into Gemini Content objects.

    System instructions are intentionally excluded here and sent via GenerateContentConfig.
    """
    contents: list[types.Content] = []
    for item in request.history:
        if item.role is MessageRole.TOOL:
            contents.append(
                types.Content(
                    role="user",
                    parts=[
                        types.Part.from_function_response(
                            name=item.tool_name or "tool_output",
                            response={"result": item.content, "tool_call_id": item.tool_call_id},
                        )
                    ],
                )
            )
            continue
        role = "model" if item.role is MessageRole.ASSISTANT else "user"
        contents.append(types.Content(role=role, parts=[types.Part.from_text(text=item.content)]))
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=request.prompt)]))
    return contents


def build_gemini_tools(request: GenerationRequest) -> list[types.Tool] | None:
    """Convert provider-independent ToolDeclarations into Gemini SDK Tool objects."""
    if not request.tools:
        return None
    declarations = [
        types.FunctionDeclaration(
            name=tool.name,
            description=tool.description,
            parameters_json_schema=tool.parameters_schema,
        )
        for tool in request.tools
    ]
    return [types.Tool(function_declarations=declarations)]


def build_gemini_tool_config(request: GenerationRequest) -> types.ToolConfig | None:
    """Convert ToolChoiceMode and allowed_tool_names into Gemini FunctionCallingConfig."""
    if request.tool_choice is None and not request.allowed_tool_names:
        return None
    mode_map = {
        ToolChoiceMode.AUTO: types.FunctionCallingConfigMode.AUTO,
        ToolChoiceMode.ANY: types.FunctionCallingConfigMode.ANY,
        ToolChoiceMode.NONE: types.FunctionCallingConfigMode.NONE,
    }
    mode = mode_map[request.tool_choice] if request.tool_choice is not None else None
    allowed = list(request.allowed_tool_names) if request.allowed_tool_names else None
    return types.ToolConfig(
        function_calling_config=types.FunctionCallingConfig(
            mode=mode,
            allowed_function_names=allowed,
        )
    )


def build_generation_config(
    request: GenerationRequest,
    *,
    default_temperature: float,
    default_max_output_tokens: int | None,
    structured_spec: StructuredOutputSpec | None = None,
) -> types.GenerateContentConfig:
    """Build GenerateContentConfig from normalized request and validated defaults."""
    cfg = request.config
    temperature = cfg.temperature if cfg.temperature is not None else default_temperature
    max_output_tokens = (
        cfg.max_output_tokens if cfg.max_output_tokens is not None else default_max_output_tokens
    )
    stop_sequences = list(cfg.stop_sequences) if cfg.stop_sequences else None

    active_spec = structured_spec if structured_spec is not None else request.structured_output
    response_mime_type: str | None = None
    response_json_schema: dict[str, Any] | None = None
    if active_spec is not None:
        response_mime_type = "application/json"
        if active_spec.output_format is StructuredOutputFormat.JSON_SCHEMA:
            if not active_spec.json_schema:
                raise InvalidGenerationRequestError(
                    "JSON_SCHEMA structured output requires a non-empty json_schema.",
                    provider_id=GEMINI_PROVIDER_ID,
                )
            response_json_schema = active_spec.json_schema
    elif cfg.response_format is ResponseFormatType.JSON_OBJECT:
        response_mime_type = "application/json"

    return types.GenerateContentConfig(
        system_instruction=request.system_instruction,
        temperature=temperature,
        max_output_tokens=max_output_tokens,
        top_p=cfg.top_p,
        top_k=cfg.top_k,
        stop_sequences=stop_sequences,
        presence_penalty=cfg.presence_penalty,
        frequency_penalty=cfg.frequency_penalty,
        seed=cfg.seed,
        response_mime_type=response_mime_type,
        response_json_schema=response_json_schema,
        tools=build_gemini_tools(request),
        tool_config=build_gemini_tool_config(request),
    )


def _extract_response_metadata(response: Any) -> dict[str, object]:
    metadata: dict[str, object] = {}
    model_version = getattr(response, "model_version", None)
    if isinstance(model_version, str) and model_version:
        metadata["model_version"] = model_version
    usage = getattr(response, "usage_metadata", None)
    thoughts_tokens = getattr(usage, "thoughts_token_count", None) if usage is not None else None
    safe_thoughts = _safe_usage_count(thoughts_tokens)
    if safe_thoughts is not None:
        metadata["thoughts_tokens"] = safe_thoughts
    prompt_feedback = getattr(response, "prompt_feedback", None)
    block_reason = getattr(prompt_feedback, "block_reason", None) if prompt_feedback else None
    if block_reason is not None:
        metadata["block_reason"] = getattr(block_reason, "name", str(block_reason))
    candidates = getattr(response, "candidates", None) or []
    if candidates:
        raw_finish = getattr(candidates[0], "finish_reason", None)
        if raw_finish is not None:
            metadata["provider_finish_reason"] = getattr(raw_finish, "name", str(raw_finish))
    return metadata


def _extract_first_finish_reason(response: Any) -> FinishReason:
    candidates = getattr(response, "candidates", None) or []
    if not candidates:
        return FinishReason.UNKNOWN
    return map_finish_reason(getattr(candidates[0], "finish_reason", None))


def _extract_text(response: Any) -> str:
    text = getattr(response, "text", None)
    if isinstance(text, str):
        return text
    return ""


def _extract_function_calls(response: Any) -> tuple[ToolCallRequest, ...]:
    """Extract and normalize Gemini FunctionCall parts into ToolCallRequest items."""
    raw_calls: list[Any] = []
    direct_calls = getattr(response, "function_calls", None)
    if isinstance(direct_calls, (list, tuple)):
        raw_calls.extend(direct_calls)
    else:
        candidates = getattr(response, "candidates", None) or []
        if candidates:
            content = getattr(candidates[0], "content", None)
            parts = getattr(content, "parts", None) or []
            for part in parts:
                fc = getattr(part, "function_call", None)
                if fc is not None:
                    raw_calls.append(fc)

    normalized: list[ToolCallRequest] = []
    for idx, call in enumerate(raw_calls):
        raw_name = getattr(call, "name", None)
        if not isinstance(raw_name, str) or not raw_name.strip():
            raise InvalidProviderResponseError(
                "Gemini returned a function call without a valid tool name.",
                provider_id=GEMINI_PROVIDER_ID,
            )
        raw_args = getattr(call, "args", None)
        if raw_args is None:
            parsed_args: dict[str, Any] = {}
        elif isinstance(raw_args, dict):
            parsed_args = raw_args
        elif isinstance(raw_args, str):
            try:
                decoded = json.loads(raw_args)
            except json.JSONDecodeError as error:
                raise InvalidProviderResponseError(
                    "Gemini returned malformed JSON in function-call arguments.",
                    provider_id=GEMINI_PROVIDER_ID,
                ) from error
            if not isinstance(decoded, dict):
                raise InvalidProviderResponseError(
                    "Gemini function-call arguments must decode to a JSON object.",
                    provider_id=GEMINI_PROVIDER_ID,
                )
            parsed_args = decoded
        else:
            raise InvalidProviderResponseError(
                "Gemini returned unsupported function-call arguments type.",
                provider_id=GEMINI_PROVIDER_ID,
            )

        raw_id = getattr(call, "id", None)
        call_id = (
            raw_id.strip()
            if isinstance(raw_id, str) and raw_id.strip()
            else f"gemini_call_{idx}_{uuid.uuid4().hex[:12]}"
        )
        try:
            normalized.append(
                ToolCallRequest(
                    tool_call_id=call_id,
                    tool_name=raw_name.strip(),
                    arguments=parsed_args,
                )
            )
        except Exception as error:
            raise InvalidProviderResponseError(
                "Gemini returned an invalid function call structure.",
                provider_id=GEMINI_PROVIDER_ID,
            ) from error
    return tuple(normalized)


def normalize_generation_response(
    response: Any,
    *,
    model: str,
    request_id: str | None = None,
) -> GenerationResponse:
    """Convert a native Gemini GenerateContentResponse into GenerationResponse."""
    finish_reason = _extract_first_finish_reason(response)
    text = _extract_text(response).strip()
    tool_calls = _extract_function_calls(response)
    if tool_calls and finish_reason in (FinishReason.STOP, FinishReason.UNKNOWN):
        finish_reason = FinishReason.TOOL_CALL

    if not text and not tool_calls:
        if finish_reason.is_safety_related:
            raise InvalidProviderResponseError(
                "Gemini blocked the response due to safety policies.",
                provider_id=GEMINI_PROVIDER_ID,
            )
        raise InvalidProviderResponseError(
            "Gemini returned an empty or unusable response.",
            provider_id=GEMINI_PROVIDER_ID,
        )
    return GenerationResponse(
        content=text,
        provider=GEMINI_PROVIDER_ID,
        model=model,
        finish_reason=finish_reason,
        usage=map_usage_metadata(getattr(response, "usage_metadata", None)),
        tool_calls=tool_calls,
        request_id=request_id,
        metadata=_extract_response_metadata(response),
    )


def normalize_structured_response(
    response: Any,
    *,
    model: str,
    output_spec: StructuredOutputSpec,
    request_id: str | None = None,
) -> StructuredOutputResponse:
    """Parse, schema-verify, and normalize a structured JSON response from Gemini."""
    normalized = normalize_generation_response(response, model=model, request_id=request_id)
    try:
        parsed = json.loads(normalized.content)
    except json.JSONDecodeError as error:
        raise InvalidProviderResponseError(
            "Gemini returned malformed JSON for structured output.",
            provider_id=GEMINI_PROVIDER_ID,
        ) from error
    if not isinstance(parsed, (dict, list)):
        raise InvalidProviderResponseError(
            "Gemini structured output must be a JSON object or array.",
            provider_id=GEMINI_PROVIDER_ID,
        )

    validation_status = StructuredValidationStatus.PARSED_UNVALIDATED
    if (
        output_spec.output_format is StructuredOutputFormat.JSON_SCHEMA
        and output_spec.json_schema is not None
    ):
        try:
            validate_parsed_against_json_schema(parsed, output_spec.json_schema)
        except ValueError as error:
            raise InvalidProviderResponseError(
                "Gemini structured output violated the requested JSON Schema.",
                provider_id=GEMINI_PROVIDER_ID,
            ) from error
        validation_status = StructuredValidationStatus.VALIDATED

    return StructuredOutputResponse(
        raw_text=normalized.content,
        parsed=parsed,
        provider=GEMINI_PROVIDER_ID,
        model=model,
        output_format=output_spec.output_format,
        finish_reason=normalized.finish_reason,
        usage=normalized.usage,
        validation_status=validation_status,
        schema_name=output_spec.schema_name,
        request_id=request_id,
        metadata=normalized.metadata,
    )


def chunk_to_stream_events(
    chunk: Any,
    *,
    model: str,
    request_id: str | None = None,
) -> tuple[StreamEvent, ...]:
    """Convert a native Gemini stream chunk into normalized TEXT_DELTA / TOOL_CALL events."""
    events: list[StreamEvent] = []
    delta = _extract_text(chunk)
    if delta:
        events.append(
            StreamEvent(
                event_type=StreamEventType.TEXT_DELTA,
                provider=GEMINI_PROVIDER_ID,
                model=model,
                delta=delta,
                request_id=request_id,
            )
        )
    tool_calls = _extract_function_calls(chunk)
    if tool_calls:
        events.append(
            StreamEvent(
                event_type=StreamEventType.TOOL_CALL,
                provider=GEMINI_PROVIDER_ID,
                model=model,
                tool_calls=tool_calls,
                request_id=request_id,
            )
        )
    return tuple(events)


def chunk_to_stream_event(
    chunk: Any,
    *,
    model: str,
    request_id: str | None = None,
) -> StreamEvent | None:
    """Backward-compatible single-event helper for text-delta chunks."""
    events = chunk_to_stream_events(chunk, model=model, request_id=request_id)
    return events[0] if events else None


def _is_api_key_invalid_error(error: errors.APIError) -> bool:
    details = getattr(error, "details", None)
    serialized = str(details or "") + " " + str(getattr(error, "message", "") or "")
    upper = serialized.upper()
    return "API_KEY_INVALID" in upper or "API KEY NOT VALID" in upper


def translate_gemini_error(error: Exception) -> ProviderError:
    """Translate Gemini SDK, timeout, and transport errors into sanitized ProviderErrors."""
    if isinstance(error, ProviderError):
        return error
    if isinstance(error, TimeoutError):
        return ProviderTimeoutError(
            "Gemini request timed out.",
            provider_id=GEMINI_PROVIDER_ID,
        )
    if isinstance(error, errors.APIError):
        code = getattr(error, "code", None)
        if code in (401, 403) or (code == 400 and _is_api_key_invalid_error(error)):
            return ProviderAuthenticationError(
                "Gemini authentication or permission check failed.",
                provider_id=GEMINI_PROVIDER_ID,
            )
        if code == 429:
            return ProviderRateLimitError(
                "Gemini rate limit or quota exceeded.",
                provider_id=GEMINI_PROVIDER_ID,
            )
        if code in (408, 504):
            return ProviderTimeoutError(
                "Gemini request timed out.",
                provider_id=GEMINI_PROVIDER_ID,
            )
        if code in (400, 404):
            return InvalidGenerationRequestError(
                "Gemini rejected the request or configured model.",
                provider_id=GEMINI_PROVIDER_ID,
            )
        return ProviderExecutionError(
            "Gemini service returned an upstream error.",
            provider_id=GEMINI_PROVIDER_ID,
            retryable=True,
        )
    return ProviderExecutionError(
        "Unexpected error communicating with Gemini.",
        provider_id=GEMINI_PROVIDER_ID,
        retryable=True,
    )
