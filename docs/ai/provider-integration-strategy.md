# AI Provider Integration Strategy

> **Status:** Foundation Prepared (`google-genai` locked & installed; live `GeminiProvider` adapter deferred)
> **Architectural Direction:** **Gemini First, Provider Independent by Design.**
> **Related Documents:**
> [Gemini Setup Guide](./gemini-setup.md) ·
> [Intelligence Service README](../../apps/intelligence/README.md) ·
> [Service Security](../security/intelligence-service-security.md) ·
> [Integration Contract](../api/intelligence-service-contract.md) ·
> [AI Architecture](../architecture/ai-architecture.md)

---

## 1. Introduction & Objectives

This document records the official SDK evaluation, model selection strategy, dependency setup, configuration requirements, security/privacy considerations, and future expansion plan for integrating **Google Gemini** into the EduPilot AI Intelligence Service (`apps/intelligence/`).

This task establishes the **provider foundation only** — it does not implement the full `GeminiProvider` adapter, agent routing, RAG, streaming endpoints, or automatic fallback.

---

## 2. Existing Phase 1 Architecture Summary

- **Python / Runtime:** Python `3.13.7` locally (`requires-python = ">=3.12,<3.15"`), FastAPI, Pydantic v2, Pydantic Settings, managed with **`uv` (`0.13.7`)** and cross-platform `apps/intelligence/uv.lock`.
- **Service Boundary:** Next.js → NestJS (auth, authorization, RLS, persistence) → private FastAPI (`apps/intelligence/`) → external AI providers. FastAPI holds **zero** Supabase database credentials.
- **Existing Provider Abstraction:** `app/providers/base.py` defines the vendor-independent `ModelProvider` `Protocol`. `app/providers/registry.py` and `app/providers/factory.py` resolve the explicitly configured adapter.
- **Existing Adapters:**
  - `app/providers/adapters/openai.py` (**Implemented, optional**): Uses `openai>=2,<3` Responses API (`store=False`, `max_retries=0`, `max_output_tokens=2000`). Retained intact for optional use and future evaluation comparisons.
  - `app/providers/adapters/gemini.py` (**Placeholder**): Implements `ModelProvider` signature and raises `ProviderNotConfigured` cleanly until live integration is approved.
- **Default Safe Mode:** `MODEL_PROVIDER=disabled` starts cleanly (`/health` returns `200 OK`) and fails closed on generation (`503 PROVIDER_NOT_CONFIGURED`).

---

## 3. AI Provider Integration Philosophy

- **Gemini First, Provider Independent by Design:** Gemini is the intended primary provider, **not** an architectural dependency of agents, orchestration, or NestJS contracts.
- Agents (`edututor`, `mentor`, and future agents) depend strictly on `ModelProvider` — never on `google.genai` or `openai` SDK types.
- NestJS consumes normalized EduPilot contracts (`AgentResponse`) and never depends on Gemini JSON formats.
- No silent model substitution, no fabricated success text, and no automatic cross-vendor fallback in this phase.

---

## 4. Official Gemini SDK Evaluation (`google-genai`)

Google's unified official Python SDK is **`google-genai`** (`googleapis/python-genai`). Legacy SDK packages (such as `google-generativeai`) are superseded and **not** used.

| Criterion              | Verified Finding (`google-genai` 3.12.0)                                                                                      |
| :--------------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| Installation method    | `uv add "google-genai>=3.12,<4"` / `pip install google-genai`                                                                 |
| Python support         | `>=3.11` (compatible with repo baseline `>=3.12,<3.15` and local `3.13.7`)                                                    |
| Authentication         | Server-side `GEMINI_API_KEY` env var or explicit `genai.Client(api_key=...)`                                                  |
| Text generation        | `client.models.generate_content(model=..., contents=..., config=...)`                                                         |
| System instructions    | Supported natively via `types.GenerateContentConfig(system_instruction=...)`                                                  |
| Generation config      | `temperature`, `max_output_tokens`, `top_p`, `top_k`, etc. via `GenerateContentConfig`                                        |
| Structured JSON output | Native via `response_mime_type="application/json"` + `response_schema=<PydanticModel>`                                        |
| Streaming              | Supported via sync/async streaming methods (`generate_content_stream`)                                                        |
| Usage metadata         | `response.usage_metadata` (`prompt_token_count`, `candidates_token_count`, `total_token_count`, cached token count when used) |
| Error model            | Typed exceptions under `google.genai.errors`: `APIError`, `ClientError` (4xx / 429), `ServerError` (5xx)                      |
| Async support          | Native async client via `client.aio` (supports `async with genai.Client().aio as aclient:`)                                   |
| HTTP transport         | Modern async-compatible transport (`httpx2` / `httpcore2`, `anyio`, `pydantic>=2.12.5`)                                       |

### Technical Justification

- **Single unified official SDK** actively maintained by Google (`googleapis/python-genai`) covering both Gemini Developer API (AI Studio) and future Vertex AI migration if enterprise data-residency or Zero Data Retention requirements emerge.
- **First-class Pydantic v2 & async (`client.aio`) support** aligns cleanly with FastAPI's non-blocking ASGI lifecycle.
- **Zero conflicts** with existing locked dependencies (`fastapi`, `pydantic 2.14.3`, `anyio 4.16.0`, `openai>=2,<3`, `httpx>=0.28,<1`).
- **Known Limitations:**
  - Exact model IDs, rate limits, and pricing evolve; never hardcode model names outside configuration.
  - `google-genai` v3 depends on `httpx2`, adding a small transitive dependency tree (`google-auth`, `cryptography`, `requests`, `tenacity`, `truststore`).
  - Developer API (AI Studio) **paid tier** still logs prompts temporarily for abuse monitoring; strict Zero Data Retention requires Vertex AI.

---

## 5. Initial Gemini Model Strategy & Capability Comparison

Model selection is **100% configuration-driven** via `GEMINI_MODEL` (never hardcoded in orchestration logic).

- **Recommended primary development model:** **`gemini-2.5-flash`** — fast, cost-efficient workhorse suited to tutoring explanations, academic Q&A, structured output, and pilot-scale latency/budgets.
- **Optional alternative for future evaluation:** **`gemini-2.5-pro`** — stronger extended reasoning for complex STEM, coding, and multi-document analysis (higher latency and token cost).

_(Model availability, pricing, and quotas are subject to change — verify against Google's official docs before production rollout.)_

| Capability                                      | `gemini-2.5-flash` (Recommended Primary)                                                                              | `gemini-2.5-pro` (Evaluation Alternative)                 |
| :---------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------- |
| Text generation                                 | Supported                                                                                                             | Supported                                                 |
| System instructions                             | Supported                                                                                                             | Supported                                                 |
| Streaming                                       | Supported                                                                                                             | Supported                                                 |
| Structured output (JSON / schema)               | Supported                                                                                                             | Supported                                                 |
| Function calling                                | Supported                                                                                                             | Supported                                                 |
| Long context window                             | **1,048,576 input tokens** / **65,536 max output tokens**                                                             | **1,048,576 input tokens** / **65,536 max output tokens** |
| Usage metadata                                  | `prompt_token_count`, `candidates_token_count`, `total_token_count` (plus reasoning/thinking tokens billed as output) | Same                                                      |
| Multimodal input                                | Text, images, audio, video                                                                                            | Text, images, audio, video                                |
| Thinking / reasoning                            | Built-in thinking support                                                                                             | Extended thinking / reasoning                             |
| Reference paid-tier pricing (subject to change) | ~$0.30 / 1M input · ~$2.50 / 1M output                                                                                | ~$1.25–$2.50 / 1M input · ~$10.00 / 1M output             |

---

## 6. Dependency Management Strategy

- Dependency manager: **`uv` (`0.13.7`)** with committed `apps/intelligence/uv.lock`.
- Added to `[project.dependencies]` in `apps/intelligence/pyproject.toml`:
  ```toml
  "google-genai>=3.12,<4"
  ```
- Existing `openai>=2,<3` and `httpx>=0.28,<1` remain untouched for backward compatibility.
- Locked and synced via `uv lock --project apps/intelligence` and `uv sync --frozen --extra dev --project apps/intelligence`.
- No legacy `google-generativeai` package installed (single SDK per provider).

---

## 7. Configuration & Environment Requirements

Reconciled with existing `apps/intelligence/app/core/config.py` conventions (`Settings` via Pydantic Settings):

| Variable                       | Purpose                                                   | Default / Constraint | Secret? |
| :----------------------------- | :-------------------------------------------------------- | :------------------- | :-----: |
| `MODEL_PROVIDER`               | Active provider selector (`disabled \| openai \| gemini`) | `disabled`           |   No    |
| `GEMINI_API_KEY`               | Google AI Studio / Gemini API key                         | `None` (`SecretStr`) | **Yes** |
| `GEMINI_MODEL`                 | Explicitly configured model ID (e.g. `gemini-2.5-flash`)  | `None`               |   No    |
| `AI_DEFAULT_TEMPERATURE`       | Default sampling temperature for future adapters          | `0.7` (`0.0..2.0`)   |   No    |
| `AI_DEFAULT_MAX_OUTPUT_TOKENS` | Optional default output token ceiling                     | `None` (`1..65536`)  |   No    |
| `MODEL_TIMEOUT_SECONDS`        | Outbound generation timeout (below NestJS `55s`)          | `45` (`1..50`)       |   No    |

- Missing `GEMINI_API_KEY` or `GEMINI_MODEL` never breaks `/health` or service startup.
- When `MODEL_PROVIDER=gemini` is selected before the adapter is implemented, `build_provider()` fails closed with `503 PROVIDER_NOT_CONFIGURED`.
- Gemini keys are **never** exposed to Next.js or NestJS.

---

## 8. Requirements for the Future `GeminiProvider` Adapter

1. **Authentication:** Instantiate `genai.Client(api_key=...)` using `SecretStr` from `Settings`; reject empty, whitespace, or placeholder values.
2. **Text Generation:** Map normalized `instructions`, `history` (`assistant` → `"model"`, `user` → `"user"`), and user JSON envelope cleanly.
3. **System Instructions:** Pass immutable agent instructions via `GenerateContentConfig.system_instruction` — never interpolate untrusted student data into system instructions.
4. **Generation Config:** Apply `temperature`, `max_output_tokens`, and optional `top_p`/`top_k`/response schema cleanly.
5. **Structured Output:** Support Pydantic/JSON schema output when requested by future tasks.
6. **Streaming:** Support `client.aio.models.generate_content_stream` behind a normalized streaming interface when SSE endpoints are approved.
7. **Usage Metadata:** Return normalized token counts (`input`, `output`, `total`) once `AgentResponse` adds an optional `usage` field.
8. **Error Handling:** Convert `ClientError`, `ServerError`, `APIError`, and timeouts into sanitized domain exceptions (`ProviderUnavailable` / timeout) with zero credential or prompt leakage.
9. **Async Hygiene:** Use `client.aio` (non-blocking) inside FastAPI with explicit cleanup / lifespan management.
10. **Zero Automatic Cost Retries:** Disable unexpected automatic retries for generation calls (or bound explicitly by policy).

---

## 9. Security & Privacy Considerations

- **API Tier & Data Governance:**
  - **Free tier (outside EEA/UK/Switzerland):** Prompts, instructions, and files **may be used by Google to improve products and train models**, and may be reviewed by humans. **Do NOT send real student data on the free tier.**
  - **Paid tier:** Google **does not** use prompts/responses to train models; temporary abuse-monitoring logging still applies.
  - **Enterprise ZDR:** Route through **Google Cloud Vertex AI** if strict Zero Data Retention is required.
- **Credential Protection:** `GEMINI_API_KEY` lives exclusively in `apps/intelligence/.env` (ignored by Git) locally and in deployment secret managers in staging/production.
- **External SDK Logging:** `google`, `google_genai`, and `urllib3` loggers are pinned to `WARNING` in `app/core/logging.py`.
- **Academic Reliability:** Future academic/research responses must preserve verifiable source attribution and separate retrieved evidence from model-generated explanations.

---

## 10. Future Provider Expansion Strategy

Adding another provider (e.g., Anthropic, local Ollama, or Vertex AI) follows the exact same seam:

1. Add adapter module under `app/providers/adapters/<provider>.py` implementing `ModelProvider`.
2. Register its builder in `app/providers/registry.py`.
3. Add validated `SecretStr` / model config fields in `app/core/config.py`.
4. Add mocked unit tests in `tests/unit/`. Zero changes to agents or NestJS contracts.

---

## 11. Official Technical References

- Gemini API Documentation: https://ai.google.dev/gemini-api/docs
- Gemini API Quickstart: https://ai.google.dev/gemini-api/docs/quickstart
- Google Gen AI Python SDK (`googleapis/python-genai`): https://github.com/googleapis/python-genai
- Gemini API Models: https://ai.google.dev/gemini-api/docs/models
- Gemini API Pricing & Terms: https://ai.google.dev/gemini-api/docs/pricing and https://ai.google.dev/gemini-api/terms
