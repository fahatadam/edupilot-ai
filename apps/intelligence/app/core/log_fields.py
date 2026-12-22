"""Allowlisted structured-log fields for HTTP and AI usage observability."""

HTTP_LOG_FIELDS: tuple[str, ...] = (
    "request_id",
    "method",
    "status",
    "duration_ms",
)

USAGE_LOG_FIELDS: tuple[str, ...] = (
    "record_id",
    "provider",
    "model",
    "feature",
    "application_module",
    "operation",
    "outcome",
    "latency_ms",
    "provider_latency_ms",
    "time_to_first_token_ms",
    "input_tokens",
    "output_tokens",
    "total_tokens",
    "cached_input_tokens",
    "reasoning_tokens",
    "tool_use_prompt_tokens",
    "usage_source",
    "usage_metadata_available",
    "usage_complete",
    "estimated_input_cost",
    "estimated_output_cost",
    "estimated_total_cost",
    "cost_currency",
    "cost_available",
    "pricing_version",
    "pricing_effective_date",
    "error_category",
    "retry_count",
    "attempt",
    "finish_reason",
    "streaming_status",
    "tool_call_count",
    "workflow_id",
    "tool_call_cycle",
    "environment",
    "timestamp",
)

ALLOWED_LOG_EXTRA_FIELDS: tuple[str, ...] = HTTP_LOG_FIELDS + USAGE_LOG_FIELDS
