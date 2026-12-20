# Google Gemini Provider Adapter (`app/llm/providers/gemini`)

> **Status:** Implemented, Unit/Mock-Tested & Live-Verified against Google Gemini (`gemini-3.5-flash-lite`) (Task 03)
> **SDK:** `google-genai>=3.12,<4` (verified installed: **`3.12.0`**)
> **Interface:** Implements Task 02 `@runtime_checkable LLMProvider` Protocol (`app/llm/interfaces/provider.py`).

---

## 1. Architecture & File Responsibilities

| File              | Responsibility                                                                                                                                                                                                  |
| :---------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adapter.py`      | `GeminiProvider` implementing `LLMProvider` (`generate`, `stream`, `generate_structured`, `capabilities`, `get_model_metadata`). Supports injected SDK clients or per-call lifecycle.                           |
| `client.py`       | `validate_gemini_settings()`, `create_gemini_client()` (`timeout` in ms, `HttpRetryOptions(attempts=1)`), and `close_gemini_async_client()`.                                                                    |
| `mapping.py`      | Pure contract translation: `GenerationRequest` → `Content`/`GenerateContentConfig`, `FinishReason`, `TokenUsage`, response/chunk normalization, and sanitized `APIError` translation.                           |
| `capabilities.py` | Verified provider-level capabilities and model metadata (`gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-2.5-flash`, `gemini-2.5-pro`); custom/unverified model IDs honestly report `ModelStatus.UNKNOWN`. |

---

## 2. Configuration

Uses existing centralized `Settings` (`app/core/config.py`):

- `GEMINI_API_KEY` (`SecretStr`, required; placeholders/whitespace rejected)
- `GEMINI_MODEL` (required; e.g., `gemini-2.5-flash`; placeholders/whitespace rejected)
- `AI_DEFAULT_TEMPERATURE` (default `0.7`)
- `AI_DEFAULT_MAX_OUTPUT_TOKENS` (default `None`)
- `MODEL_TIMEOUT_SECONDS` (default `45`s → passed to SDK as `45_000` ms)

See [docs/ai/gemini-setup.md](../../../../../../docs/ai/gemini-setup.md) and [apps/intelligence/.env.example](../../../../.env.example).

---

## 3. Mapping & Normalization

- **System Instructions:** Sent strictly via `GenerateContentConfig.system_instruction`, never merged into user messages.
- **Conversation History:** Preserves order; maps `MessageRole.ASSISTANT` → `"model"` and `MessageRole.USER` → `"user"`.
- **Structured Output:** Sets `response_mime_type="application/json"` and passes `response_json_schema` for `JSON_SCHEMA` specs (missing schema raises `InvalidGenerationRequestError`). Validates returned JSON is a `dict` or `list`.
- **Streaming:** Emits `STARTED` → `TEXT_DELTA`* → `COMPLETED` (carrying final `finish_reason` and `usage` when available) or sanitized `ERROR`.
- **Usage & Metadata:** Maps `prompt_token_count`, `candidates_token_count`, `total_token_count`, and `cached_content_token_count`; records `model_version`, `thoughts_tokens`, and `block_reason` inside `metadata` when present.
- **Empty / Blocked Output:** Raises `InvalidProviderResponseError` (explicit safety message when `FinishReason.SAFETY`).

---

## 4. Error Translation

| Gemini / Transport Failure                 | Normalized Error                 | Retryable? |
| :----------------------------------------- | :------------------------------- | :--------: |
| Missing/placeholder API key or model       | `InvalidModelConfigurationError` |     No     |
| HTTP `401` / `403` / `400 API_KEY_INVALID` | `ProviderAuthenticationError`    |     No     |
| HTTP `400` / `404`                         | `InvalidGenerationRequestError`  |     No     |
| HTTP `429`                                 | `ProviderRateLimitError`         |    Yes     |
| HTTP `408` / `504` / `TimeoutError`        | `ProviderTimeoutError`           |    Yes     |
| HTTP `5xx` / other SDK/transport errors    | `ProviderExecutionError`         |    Yes     |
| Empty, blocked, or invalid JSON response   | `InvalidProviderResponseError`   |     No     |

Raw `response_json`, API keys, and prompt contents are **never** included in translated error messages. Original exceptions are chained internally via `raise ... from error`.

---

## 5. Testing & Opt-In Live Verification

Normal unit & mocked integration tests (no API key required):

```sh
apps/intelligence/.venv/Scripts/python.exe -m pytest apps/intelligence/tests/unit/test_gemini_adapter.py -v
```

Opt-in real Gemini API integration tests (requires your own key; never commit it):

```powershell
# Windows PowerShell
$env:RUN_LIVE_GEMINI_TESTS="1"
$env:GEMINI_API_KEY="<your-key>"
$env:GEMINI_MODEL="gemini-3.5-flash-lite"
apps/intelligence/.venv/Scripts/python.exe -m pytest apps/intelligence/tests/integration/test_gemini_live.py -v
```

---

## 6. Known Limitations & Task 04 Handoff

- **Retries/Backoff:** Disabled inside the SDK (`HttpRetryOptions(attempts=1)`); retry/backoff/circuit-breaker logic belongs to Task 10.
- **Client Pooling:** Supports passing a lifespan-managed `genai.Client` into `GeminiProvider.from_settings(settings, client=shared_client)`. Without an injected client, each call creates and closes its own client cleanly.
- **Phase 1 Wiring:** Not yet connected to FastAPI `/v1/agents/respond` — Task 04 (Centralized LLM Manager) will register and route `GeminiProvider` through the common `LLMProvider` interface.
