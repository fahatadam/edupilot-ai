# AI Token Usage, Cost, and Model Monitoring

> **Status:** Implemented (Phase 2, Task 11)
> **Scope:** Intelligence Service (`apps/intelligence`) operational observability
> **Related:** [Intelligence Service Security](../security/intelligence-service-security.md) · [Environment Configuration](../deployment/environment-configuration.md) · [Intelligence Service README](../../apps/intelligence/README.md)

## 1. Architecture

Task 11 introduces a centralized, provider-independent observability layer without adding a database or a mandatory monitoring platform to the FastAPI service.

```text
FastAPI route / feature / ToolManager
        │  trusted UsageContext (request_id, feature, module, retry, workflow)
        ▼
LLMManager / legacy IntelligenceService
        │  normalized TokenUsage + timing/outcome metadata
        ▼
ObservabilityManager
        ├─ UsageCollector ── normalizes provider usage without exposing SDK objects
        ├─ UsageTracker ──── deduplicates, costs, filters attribution metadata
        │     ├─ CostCalculator + ModelPricingRegistry
        │     ├─ UsageRepository (Protocol; bounded in-memory default)
        │     ├─ UsageMetricsCollector
        │     └─ SafeLogger (allowlisted structured operational logs)
        └─ UsageRecord (immutable Pydantic contract; no prompts/responses)
```

All model interactions routed through `LLMManager` (`generate`, `generate_structured`, and `stream`) produce one usage record per operation. The legacy `/v1/agents/respond` provider path is also instrumented so existing Task 01-04 behavior remains observable. `ToolManager` routes every model cycle through `LLMManager`, so tool-call workflows produce one record per cycle rather than one combined estimate.

### Architectural assessment and gaps

- Provider usage metadata becomes available in `GenerationResponse.usage`, `StructuredOutputResponse.usage`, `StreamEvent.usage`, and normalized legacy provider results. Gemini exposes real token counts; missing metadata remains `None`.
- The Intelligence Service is intentionally stateless and holds no Supabase database credentials. Production persistence therefore belongs behind a repository boundary and should be owned by NestJS/Supabase or an approved external collector, not by a new FastAPI database dependency.
- The current branch has sanitized `ProviderError` categories and `retryable` flags, but no retry/circuit-breaker execution engine. Task 11 provides trusted `retry_count`/attempt attribution and deduplication so a future resilience layer can record attempts without double counting.
- No built-in provider prices are hardcoded. Operators must supply verified pricing through `MODEL_PRICING_JSON`; otherwise usage is still recorded and cost is explicitly unavailable.

## 2. Normalized token usage

`app/llm/contracts/usage.py` defines the provider-independent `TokenUsage` contract:

| Field                                       | Meaning                                                 | Missing-value behavior                                    |
| :------------------------------------------ | :------------------------------------------------------ | :-------------------------------------------------------- |
| `prompt_tokens` (alias `input_tokens`)      | Provider-reported input/prompt tokens                   | `None`                                                    |
| `completion_tokens` (alias `output_tokens`) | Provider-reported output/candidate tokens               | `None`                                                    |
| `total_tokens`                              | Provider-reported total, when supplied                  | `None`; never inferred and presented as provider-reported |
| `cached_tokens`                             | Cached input tokens, when supported                     | `None`                                                    |
| `reasoning_tokens`                          | Thinking/reasoning tokens, when separately reported     | `None`                                                    |
| `tool_use_prompt_tokens`                    | Provider-reported tool-use prompt tokens, when supplied | `None`                                                    |

Rules:

- Counts are non-negative `StrictInt` values. Booleans, strings, negative numbers, and floats are rejected rather than coerced.
- A missing count is never silently replaced with zero. Zero is retained only when the provider actually reported zero.
- Internally contradictory metadata (for example, a cached count larger than the prompt count, or a total smaller than prompt + completion) drops the contradictory derived field while preserving valid counts.
- `UsageSource` distinguishes `provider_reported`, `estimated`, and `unavailable`. Task 11 does not estimate token counts from characters or chunks; estimated provenance is reserved for a future explicitly identified estimator.
- `UsageCollector` accepts `TokenUsage`, mappings, or attribute-bearing objects using standardized aliases. It reads only known scalar fields and never stores raw SDK usage objects.

## 3. Gemini and provider integration

The Gemini adapter maps the installed `google-genai` `GenerateContentResponseUsageMetadata` fields in `app/llm/providers/gemini/mapping.py`:

| Gemini SDK field              | Normalized field         |
| :---------------------------- | :----------------------- |
| `prompt_token_count`          | `prompt_tokens`          |
| `candidates_token_count`      | `completion_tokens`      |
| `total_token_count`           | `total_tokens`           |
| `cached_content_token_count`  | `cached_tokens`          |
| `thoughts_token_count`        | `reasoning_tokens`       |
| `tool_use_prompt_token_count` | `tool_use_prompt_tokens` |

Gemini mapping accepts both SDK objects and mapping-shaped usage metadata, validates each value independently, preserves partial metadata, and drops contradictory fields without failing an otherwise valid model response. Normal generation and structured output carry normalized usage on the response. Streaming accumulates cumulative usage snapshots without summing chunk counts.

The legacy `OpenAIProvider` also implements the optional `UsageReportingModelProvider` protocol and normalizes Responses API input/output/total/cached/reasoning token metadata when supplied. Unsupported or missing provider fields remain `None`.

## 4. Streaming, tool calling, and retries

### Streaming

- `LLMManager.stream()` merges cumulative usage metadata with `merge_cumulative_usage()`: newer non-null fields win, missing fields fall back to the prior snapshot, and contradictory totals are dropped instead of double-counted.
- Gemini's adapter accumulates cumulative chunk usage and attaches the accumulated snapshot to the terminal `COMPLETED` or `ERROR` event when available.
- Duplicate terminal usage reports are merged as snapshots, not added.
- An interrupted stream with no complete provider usage records `usage = None`; partial output is not converted into fabricated token counts.
- Stream state records `completed`, `interrupted`, or `cancelled`. A stream that closes before a terminal event is recorded as `cancelled`; an error after emission is `partial_success` with `streaming_status = interrupted`.
- Time to first token is measured with `time.perf_counter()` from request initiation to the first non-empty text delta or tool-call event. `provider_latency_ms` for streaming is the accumulated time spent awaiting provider chunks.

### Tool calling

- Each `ToolManager.run_workflow()` model cycle calls `LLMManager.generate()` under a trusted usage context containing a shared `workflow_id` and a 1-based `tool_call_cycle`.
- Every cycle produces a separate `UsageRecord`; follow-up model generation after tool results is therefore counted separately.
- Tool execution itself is not model token consumption and does not create a provider usage record. Tool-call response counts are recorded as `tool_call_count` on the model interaction.
- `workflow_id` defaults to the trusted request identifier when available, otherwise a generated workflow identifier.

### Retries and deduplication

- `retry_count` and `attempt` are captured from trusted `UsageContext` (or an explicit observation override). `attempt` defaults to `retry_count + 1`.
- The repository deduplication key is `request_id | operation | attempt | workflow_id | tool_call_cycle` (hashed if longer than 256 characters). Re-recording the same event is idempotent and does not duplicate metrics or logs.
- Retry attempts with a higher `retry_count` or distinct workflow/cycle produce distinct records instead of overwriting prior attempts.
- Retry/circuit-breaker policy is not introduced in Task 11. A future resilience layer must bind the trusted request ID and attempt index around each provider call.

## 5. Performance and request outcomes

Each `UsageRecord` captures unique record/request identifiers, provider, canonical model, feature and application module, operation type, UTC timestamps, monotonic duration (`latency_ms`), provider timing, optional TTFT, finish reason, streaming status, tool-call count, outcome, error category, retry count/attempt, environment, and pricing metadata. Provider execution duration is kept separate from total application processing duration.

Standardized outcomes in `RequestOutcome`:

- `success`
- `failed`
- `timeout`
- `cancelled`
- `rate_limited`
- `quota_exceeded`
- `provider_unavailable`
- `partial_success`

`ProviderErrorCategory` values are mapped centrally in `LLMManager` rather than redefined by features. Invalid configuration/authentication and provider-failure categories map to `provider_unavailable`; timeout and rate-limit categories map to their matching outcomes; errors after partial stream output map to `partial_success`; other errors map to `failed`. Failed attempts still record usage when the provider error carries valid normalized usage metadata.

## 6. Pricing and cost estimation

Pricing is data-driven in `app/usage/pricing.py` and `app/usage/calculator.py`. No provider prices are hardcoded. Operators supply provider-verified definitions through `MODEL_PRICING_JSON` as a JSON array (or one object). The following is a schema template, not a live price list; placeholders must be replaced with verified decimal values before the service will start:

```json
[
  {
    "provider": "gemini",
    "model": "<configured-model-id>",
    "currency": "USD",
    "pricing_unit": "per_million_tokens",
    "input_price": "<provider-verified-input-price>",
    "output_price": "<provider-verified-output-price>",
    "cached_input_price": "<optional-provider-verified-cached-price>",
    "reasoning_price": "<optional-separate-reasoning-price>",
    "tool_use_prompt_price": "<optional-separate-tool-prompt-price>",
    "effective_date": "2026-12-22",
    "version": "provider-pricing-2026-12-22"
  }
]
```

Fields:

- `provider`, `model`, `currency`, `input_price`, `output_price`, `effective_date`, `version` are required.
- `pricing_unit` supports `per_token`, `per_thousand_tokens`, or `per_million_tokens` (default). Use `per_million_tokens` for standard provider list prices.
- `cached_input_price`, `reasoning_price`, and `tool_use_prompt_price` are optional additional rates.
- `version` and `effective_date` identify exactly which definition produced an estimate. The latest definition whose `effective_date` is on or before the calculation date wins; an identical version/effective date replaces the prior definition.
- Invalid pricing JSON or definitions fail startup with a sanitized field-name error and never echo raw values.

Calculation uses Python `Decimal`, never binary floating-point:

```text
input_cost  = input_tokens  × input_price  / unit_divisor
output_cost = output_tokens × output_price / unit_divisor
total_cost  = input_cost + output_cost (+ separately priced categories)
```

Monetary values are rounded with `ROUND_HALF_UP` to 12 decimal places.

Rules and edge cases:

- Unknown `provider`/`model` pricing produces `available = false`, `total_cost = null`, and `reason = unknown_model_pricing`. It is never reported as zero.
- Missing token usage produces `available = false` with `missing_token_usage`, `missing_input_tokens`, or `missing_output_tokens`. Genuine zero input/output tokens can produce an available zero-cost estimate.
- Cached input tokens are priced at `cached_input_price` for the cached portion when configured; otherwise all prompt tokens are charged at the standard input rate and the estimate is marked `complete = false` with `unpriced_categories = ["cached_input_discount"]`.
- Reasoning and tool-use prompt tokens are added only when their dedicated rates are configured. Otherwise the base input/output cost remains available, but `complete = false` and `unpriced_categories` lists the missing categories. Configure these separate rates only when the provider bills those categories separately from prompt/completion counts to avoid double-counting.
- Every `CostEstimate` has `is_estimate = true`. It is a local planning estimate, not a provider invoice. Provider billing, taxes, credits, rounding, tiering, and pricing changes can differ.

### Maintaining pricing

1. Verify current rates in the provider's official pricing documentation and contract.
2. Add a new definition with a new `version` and `effective_date`; retain historical definitions so past records still identify the pricing version used.
3. Update `MODEL_PRICING_JSON` through the deployment secret/config manager and restart the Intelligence Service so the registry reloads.
4. Reconcile estimates against provider billing reports periodically; never overwrite historical usage records when prices change.

## 7. Persistence and access control

`UsageRepository` is a Protocol (`record`, `list_records`, `count`, `clear`). The only implementation in this phase is `InMemoryUsageRepository`, a thread-safe bounded deque whose default maximum is `10_000` records (`USAGE_IN_MEMORY_MAX_RECORDS`). It is intended for local operation, tests, and in-process metrics; records do not survive a restart, and deduplication only covers records still retained in the bounded window.

No Supabase client, database credential, or migration is added to FastAPI. Recommended production persistence boundary:

- Add an `ai_usage_records` table owned by NestJS/Supabase (or a dedicated approved observability store) behind a NestJS-only write boundary.
- Include a unique constraint on the deduplication key (`request_id`, operation, attempt, workflow, tool-call cycle) so retried event delivery is idempotent.
- Index timestamp, provider, model, feature, operation, outcome, and workflow ID for reporting queries.
- Store only operational metadata: no prompts, responses, student messages, tool arguments, raw provider payloads, or API keys.
- Restrict writes to the Intelligence Service/NestJS service path and restrict reads to authorized operational/admin roles through RLS or equivalent least-privilege controls.
- Define retention and deletion schedules before enabling production persistence. Because records do not contain student content, they should remain separate from student conversation retention and access controls.

Per-student attribution is not implemented. If it becomes necessary, use a separately protected pseudonymous reference approved by the security policy, never a raw student ID or email in general operational logs, and document access and retention rules first. Historical usage records are intended to be append-only; mutation controls belong at the persistence boundary.

## 8. Metrics foundation

`UsageMetricsCollector` produces an immutable `MonitoringSnapshot` without introducing Prometheus, Grafana, or OpenTelemetry as mandatory dependencies:

- Overall and per-provider, per-model (`provider/model`), and per-feature aggregates.
- Request counts by outcome, including success, failure, partial success, cancellation, timeout, rate limit, quota exhaustion, and provider unavailability.
- Input, output, total, cached, reasoning, and tool-use prompt token totals.
- Requests with/without usage and with/without available cost estimates; total estimated cost where available.
- Average latency, average TTFT (over samples that have TTFT), and retry totals.
- Error-category counts and outcome distributions.

The snapshot can later be scraped by an exporter or forwarded to an approved observability platform. Provider health counters for rate limits, quota exhaustion, and provider unavailability are included; circuit-breaker state is not available because no circuit-breaker runtime exists on this branch.

## 9. Privacy and safe logging

`SafeLogger` emits structured events (`llm_usage`, `usage_tracking_failed`, or explicit safe events) containing only allowlisted fields:

`request_id`, `record_id`, `provider`, `model`, `feature`, `application_module`, `environment`, `operation`, `outcome`, `latency_ms`, `provider_latency_ms`, `time_to_first_token_ms`, token fields, `usage_source`, `usage_metadata_available`, `usage_complete`, estimated cost fields, `cost_currency`, `cost_available`, pricing version/effective date, `error_category`, `retry_count`, `attempt`, `finish_reason`, `streaming_status`, `tool_call_count`, `workflow_id`, `tool_call_cycle`, and `timestamp`.

The serialized field is named `application_module` because Python's `LogRecord` already has a built-in `module` attribute.

Controls:

- Student messages, system prompts, full prompts, generated responses, tool arguments, student identifiers, API keys, authentication tokens, passwords, and raw provider request/response payloads are excluded from usage records and ordinary logs.
- Attribution metadata is restricted to bounded non-sensitive keys: `prompt_id`, `prompt_version`, `prompt_category`, `model_version`, `structured_output_format`, and `request_type`.
- Non-allowlisted log fields are dropped. Non-primitive values, NaN, and infinity become `[FILTERED]`.
- `sanitize_log_event()` redacts bearer tokens, Authorization/Basic headers, common API-key patterns, and secret assignments in event text and string fields.
- Failed tracking writes are swallowed by `record_safely()` and logged only as a generic `usage_tracking_failed` event; no exception details or payloads are emitted. Monitoring failures never interrupt or mask model responses/errors.
- Successful and neutral outcomes log at `INFO`; failure-oriented outcomes log at `WARNING`. External SDK/HTTP loggers remain clamped to `WARNING`.
- Access to persisted usage data should be limited to operational/observability roles; student-facing services must not expose aggregated monitoring records.

## 10. Configuration

| Variable                      | Default | Purpose                                                                                 |
| :---------------------------- | :------ | :-------------------------------------------------------------------------------------- |
| `USAGE_TRACKING_ENABLED`      | `true`  | Master switch for centralized recording, metrics, and usage logs.                       |
| `USAGE_IN_MEMORY_MAX_RECORDS` | `10000` | Maximum retained records in the local bounded repository (`1..1000000`).                |
| `MODEL_PRICING_JSON`          | `[]`    | Operator-supplied, provider-verified pricing definitions; empty means cost unavailable. |

See [Environment Configuration](../deployment/environment-configuration.md) and `apps/intelligence/.env.example`. Keep pricing and provider credentials in the deployment configuration/secret manager; never commit real prices as if they were immutable code constants or commit provider keys.

## 11. Tests and limitations

Automated tests are fully mocked and require no paid or live provider calls:

- `tests/unit/test_usage_collection.py`: usage aliases, partial/missing/contradictory metadata, provenance, cumulative streaming merge, schema validation.
- `tests/unit/test_usage_pricing_and_cost.py`: pricing registry/versioning, Decimal calculations, units, cached/reasoning/tool-use rates, unknown/missing pricing, rounding.
- `tests/unit/test_usage_persistence_and_metrics.py`: repository bounds/filtering/deduplication, attribution precedence, metadata allowlist, metrics aggregation, settings wiring.
- `tests/unit/test_observability_privacy_logging.py`: log allowlist/redaction, formatter serialization, private-content exclusion, levels.
- `tests/unit/test_gemini_usage_metadata.py`: real SDK field names via mocked objects, mapping shapes, streaming merge, error-event usage, legacy OpenAI normalization.
- `tests/integration/test_usage_observability_integration.py`: LLMManager generate/structured/stream, failures, cancellation, TTFT, retry accounting, ToolManager cycles, Gemini normalization, legacy service, HTTP routes, privacy.

Known limitations:

- No live Gemini/OpenAI call is made by tests; SDK response shapes are exercised with representative mocks.
- No provider pricing is shipped; cost remains unavailable until operators configure verified definitions.
- Mixed-currency cost aggregation is not grouped by currency in the in-process scalar metric. A deployment should keep one reporting currency or group by `cost.currency` in a future exporter.
- Production persistence, retention enforcement, and a metrics exporter/dashboard are not implemented in this task.
- There is no retry/circuit-breaker engine on this branch; retry context is ready for integration.
- Token category billing semantics vary by provider/model; separate reasoning/tool-prompt rates must match verified provider behavior.

## 12. Recommended Task 12 integration steps

1. Decide whether usage persistence is owned by NestJS/Supabase or an approved external collector; implement the `UsageRepository` adapter and migration with a unique deduplication constraint and indexes.
2. Connect any resilience/retry layer to `bind_usage_context(retry_count=..., request_id=...)` and preserve the same request correlation across attempts.
3. Populate verified current pricing for each enabled provider/model before enabling cost reporting; document the pricing owner and review cadence.
4. Export `MonitoringSnapshot` or persist records for dashboards; restrict access and retention before exposing operational analytics.
5. Revisit pseudonymous per-student attribution only if explicitly approved by the privacy/security policy; never add raw student identity to ordinary logs.
