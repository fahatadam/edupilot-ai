# EduPilot AI Intelligence Service — Integration Contract

> **Status:** Implementation-Ready Contract (Clearly Distinguishes **Implemented** vs. **Proposed**)
> **Machine-Readable Baseline:** [docs/api/openapi/intelligence-service.openapi.json](./openapi/intelligence-service.openapi.json) (exported directly from FastAPI)
> **Related Documents:**
> [Intelligence Service Architecture](../architecture/intelligence-service-architecture.md) ·
> [Service Security](../security/intelligence-service-security.md) ·
> [API Documentation](../architecture/api-documentation.md)

---

## 1. API Base Path & Service URLs

| Environment       | Example Base URL                      | Transport                              |
| :---------------- | :------------------------------------ | :------------------------------------- |
| Local development | `http://127.0.0.1:8000`               | Local loopback HTTP                    |
| Docker Compose    | `http://ai-engine:8000`               | Internal bridge network (no host port) |
| Staging / Prod    | `https://intelligence.internal` (env) | Private VPC + TLS (or mTLS)            |

All versioned endpoints use prefix `/v1`. Operational liveness/readiness probes live at `/health` and `/ready`.

### Environment Variable Reconciliation

Existing NestJS and Compose configurations already define working names. To preserve backward compatibility, **keep the existing names** rather than introducing duplicate variables:

| Conceptual Name (Proposal)        | Actual Implemented Variable | Used By              | Default / Notes                                            |
| :-------------------------------- | :-------------------------- | :------------------- | :--------------------------------------------------------- |
| `INTELLIGENCE_SERVICE_URL`        | `AI_ENGINE_URL`             | NestJS               | `http://localhost:8000` (Compose: `http://ai-engine:8000`) |
| `INTELLIGENCE_SERVICE_TIMEOUT_MS` | `AI_TIMEOUT_MS`             | NestJS               | `55000` (valid range `1000..60000`)                        |
| `INTELLIGENCE_SERVICE_TOKEN`      | `AI_ENGINE_SHARED_SECRET`   | NestJS **&** FastAPI | ≥32 unique random chars; placeholders rejected             |

---

## 2. Internal Authentication & Request Headers

### Distinction of Security Concepts

- **Service Authentication:** `Authorization: Bearer <AI_ENGINE_SHARED_SECRET>` proves the HTTP request came from an authorized internal service (NestJS).
- **Student Authentication:** Performed upstream by Next.js + Supabase Auth and independently verified by NestJS (`RS256`/`ES256` JWKS + `/auth/v1/user` email-confirmed check).
- **Student Authorization:** Enforced solely by NestJS + PostgreSQL RLS before constructing the request. **A `studentId` / `student_id` field inside JSON is never proof of identity or permission.**

### Standard Request Headers

```http
Authorization: Bearer <AI_ENGINE_SHARED_SECRET>
Content-Type: application/json
X-Request-Id: <uuid-v4-correlation-id>
```

- FastAPI reads `X-Request-Id` case-insensitively (`x-request-id`), preserves valid UUIDs, and generates a fresh UUID v4 if missing or invalid.
- FastAPI returns `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, and `X-Frame-Options: DENY` on all responses.
- Shared secret verification uses constant-time `secrets.compare_digest` (`app/core/tokens.py`).

---

## 3. Implemented Endpoints (Active Baseline)

These endpoints are **implemented today** in `apps/intelligence/` and exported in [intelligence-service.openapi.json](./openapi/intelligence-service.openapi.json).

### 3.1 `GET /health` — Liveness Probe (Unauthenticated)

Verifies only that the FastAPI process is running. **Does not check or imply AI provider availability.**

```json
{
  "status": "ok",
  "service": "edupilot-ai-engine"
}
```

### 3.2 `GET /ready` — Readiness Probe (Authenticated)

Protected by `verify_backend`. Reports configuration readiness without exposing secret values or calling external providers.

```json
{
  "status": "not_ready",
  "service": "edupilot-ai-engine",
  "internal_auth_configured": true,
  "provider_configured": false,
  "provider": "disabled"
}
```

`status` is `"ready"` only when both `internal_auth_configured` and `provider_configured` are `true`.

### 3.3 `POST /v1/agents/respond` — Current Generation Endpoint (Authenticated)

Active endpoint invoked by NestJS `AiEngineClient.respond()`.

**Request (`AgentRequest` — `extra="forbid"`, strings trimmed):**

```json
{
  "studentId": "20000000-0000-4000-8000-000000000001",
  "agent": "edututor",
  "message": "Explain the principles of object-oriented programming.",
  "history": [
    { "role": "user", "content": "What is a class?" },
    { "role": "assistant", "content": "A class is a blueprint for creating objects." }
  ],
  "context": {
    "studyLevel": 200,
    "careerGoal": "Backend software engineer"
  }
}
```

| Field                | Type / Constraints                | Required | Notes                                     |
| :------------------- | :-------------------------------- | :------: | :---------------------------------------- |
| `studentId`          | UUID string                       |   Yes    | Scoping reference only; omitted from LLM  |
| `agent`              | `"edututor" \| "mentor"`          |   Yes    | Must match registered `AGENTS`            |
| `message`            | string (`1..8000` chars)          |   Yes    | Trimmed; non-empty                        |
| `history`            | array (`0..20` items)             |    No    | Defaults to `[]`; `system` role forbidden |
| `history[].role`     | `"user" \| "assistant"`           |   Yes    | Strict allowlist                          |
| `history[].content`  | string (`1..12000` chars)         |   Yes    | Bounded turn content                      |
| `context.studyLevel` | int (`100..900`) or `null`        |    No    | Defaults to `null`                        |
| `context.careerGoal` | string (`<=1000` chars) or `null` |    No    | Defaults to `null`                        |

**Response (`AgentResponse` — `200 OK`):**

```json
{
  "content": "Object-oriented programming is a programming paradigm...",
  "provider": "openai",
  "model": "configured-model-id"
}
```

| Field      | Type / Constraints        | Notes                                   |
| :--------- | :------------------------ | :-------------------------------------- |
| `content`  | string (`1..12000` chars) | Non-empty trimmed generated text        |
| `provider` | string (`min_length=1`)   | Actual provider used (never fabricated) |
| `model`    | string (`min_length=1`)   | Actual model ID used (never fabricated) |

---

## 4. Proposed Future Endpoint Contract (`NOT YET IMPLEMENTED`)

> **Important:** The endpoint below is a **design proposal** for future multi-task execution. It does **not** exist in FastAPI yet. When implemented, it must be added **alongside** `POST /v1/agents/respond` so existing clients continue working until migrated.

### 4.1 `POST /v1/intelligence/execute` (Proposed)

Unified entry point supporting explicit `task`, `options`, structured `output`, and execution `metadata`.

**Proposed Request:**

```json
{
  "request_id": "req_123456",
  "student_id": "20000000-0000-4000-8000-000000000001",
  "conversation_id": "30000000-0000-4000-8000-000000000002",
  "agent": "edututor",
  "task": "answer_academic_question",
  "input": {
    "message": "Explain the principles of object-oriented programming.",
    "history": []
  },
  "context": {
    "course": "Software Engineering",
    "level": "200",
    "subject": "Programming"
  },
  "options": {
    "response_format": "markdown"
  }
}
```

**Proposed Validation Rules:**

- `request_id`: unique non-empty identifier (`<=128` chars) — also echoed in `X-Request-Id`.
- `student_id`: UUID supplied by trusted NestJS only (not independent auth).
- `conversation_id`: optional UUID.
- `agent`: allowlisted ID (`edututor`, `mentor` / future `edupilot_mentor`, `academic_assistant`, `learning_support`).
- `task`: explicit allowlisted task enum (e.g., `answer_academic_question`, `explain_concept`, `study_plan_guidance`).
- `input.message`: `1..8000` chars; `input.history`: max `20` items (`user`\|`assistant` only).
- `context`: strictly bounded, authorized fields only (`extra="forbid"`).
- `options.response_format`: `"markdown" \| "plain_text"`.

**Proposed Response (`200 OK`):**

```json
{
  "request_id": "req_123456",
  "status": "completed",
  "agent": "edututor",
  "output": {
    "content": "Object-oriented programming is a programming paradigm...",
    "format": "markdown"
  },
  "metadata": {
    "provider": "gemini",
    "model": "configured-model",
    "processing_time_ms": 1250
  }
}
```

- Never return internal secrets, system prompts, hidden reasoning, or infrastructure stack details.
- Never claim `provider: "gemini"` unless a real Gemini adapter actually executed the request.
- Allowed `status` values: `"completed"` (future: `"partial"` if streaming/fallback policy requires).

### Safe Migration Strategy (Implemented → Proposed)

1. Keep `/health`, `/ready`, and `POST /v1/agents/respond` untouched until `/v1/intelligence/execute` is implemented and contract-tested.
2. Share internal execution logic via `IntelligenceService` so both endpoints behave consistently.
3. Migrate NestJS `AiEngineClient` behind contract tests before deprecating `/v1/agents/respond`.
4. Note: `GET /v1/health` is an optional future alias only; retain `GET /health` for Docker Compose health checks.

---

## 5. Error Response Contract

All FastAPI errors return a unified sanitized JSON structure:

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "Check your request fields.",
    "requestId": "11111111-1111-4111-8111-111111111111"
  }
}
```

_(Implemented field name is camelCase `requestId`; future `/v1/intelligence/execute` should standardize on the same envelope or explicitly document a `details: null` additive field rather than inventing a conflicting format.)_

### Status Code & Retry Matrix

| HTTP | Implemented Code                                    | Target Canonical Meaning                           |     Retryable?      | Log Level | Underlying Cause Exposed? |
| :--: | :-------------------------------------------------- | :------------------------------------------------- | :-----------------: | :-------: | :-----------------------: |
| 400  | `REQUEST_FAILED` (FastAPI) / `INVALID_INPUT` (Nest) | Malformed request / bad `Host`                     |         No          |  `INFO`   |            No             |
| 401  | `UNAUTHORIZED`                                      | Missing/invalid internal secret                    |         No          | `WARNING` |            No             |
| 403  | `FORBIDDEN`                                         | Authenticated caller lacks permission              |         No          | `WARNING` |            No             |
| 404  | `NOT_FOUND` (default)                               | Unknown route/resource                             |         No          |  `INFO`   |            No             |
| 413  | `PAYLOAD_TOO_LARGE`                                 | Exceeds `MAX_REQUEST_BYTES` (1 MB) / Nest 40 KB    |         No          | `WARNING` |            No             |
| 422  | `INVALID_INPUT`                                     | Pydantic validation failed (`extra="forbid"`)      |         No          |  `INFO`   | No (field values omitted) |
| 429  | `RATE_LIMITED` (enforced in NestJS)                 | Per-student quota exceeded (10/min AI, 60/min API) |   After cooldown    |  `INFO`   |            No             |
| 500  | `INTERNAL_ERROR`                                    | Unexpected internal failure                        | Conditional (max 1) |  `ERROR`  |   No (no stack traces)    |
| 502  | `PROVIDER_UNAVAILABLE`                              | Upstream AI provider error                         |       Bounded       |  `ERROR`  |            No             |
| 503  | `SERVICE_UNAVAILABLE` / `PROVIDER_NOT_CONFIGURED`   | Secret or provider unconfigured                    |  No (until fixed)   | `WARNING` |            No             |
| 504  | `UPSTREAM_TIMEOUT` (NestJS timeout)                 | Exceeded timeout budget                            |       Bounded       | `WARNING` |            No             |

> **Current NestJS Mapping Nuance:** `AiEngineClient` currently preserves `503` explicitly, maps fetch timeouts to `504`, and collapses other non-OK statuses (`401`, `413`, `422`, `500`, `502`) to `502 BadGatewayException`. Distinguish `401`/`422` in internal operational alerts in a future update while keeping client-facing messages sanitized.

---

## 6. Timeout, Retry, and Idempotency Policies

### Cascading Timeout Budget (Implemented)

```text
Next.js Gateway (65,000 ms)
  └── NestJS AiEngineClient (55,000 ms via AI_TIMEOUT_MS)
        └── FastAPI Provider Adapter (45,000 ms via MODEL_TIMEOUT_SECONDS)
```

Health checks (`/health`, `/ready`) should use short probe timeouts (e.g., `3,000–5,000 ms`). Connection timeouts should be kept short (`<=5,000 ms`) when introducing connection pooling.

### Retry Policy

- **Implemented:** `max_retries=0` for LLM generation calls in both NestJS and `OpenAIProvider` (avoids duplicate cost and prolonged waits).
- **Future optional retry rule:** Only transient network errors, `502`, `503` (transient overload, **not** `PROVIDER_NOT_CONFIGURED`), and `504` may be retried with bounded exponential backoff + jitter (max 1–2 attempts). Never auto-retry `400`, `401`, `403`, `404`, `413`, or `422`.

### Idempotency Expectations

- `X-Request-Id` (and proposed `request_id`) currently provides **trace correlation only**, **not** exactly-once deduplication.
- Retrying a timed-out LLM call today may incur a second provider call.
- True idempotency (future work) requires a shared store (e.g., Redis/DB) keyed by `(student_id, idempotency_key)` with short TTL before enabling automatic retries for state-changing or paid AI calls.

---

## 7. Request Size Limits & Rate Limiting

- **Next.js Gateway & NestJS:** `40,000` UTF-8 bytes maximum body (`8,000`-character message contract).
- **FastAPI Intelligence Service:** `1,000,000` streamed bytes default (`MAX_REQUEST_BYTES`), accommodating bounded 20-turn history (`12,000` chars max each) and future bounded RAG chunks.
- **Rate Limiting:** Enforced per verified student in NestJS (`StudentThrottlerGuard`: `60/min` global, `10/min` on `POST /v1/ai/messages`). Move to shared Redis before scaling NestJS beyond one replica.

---

## 8. Request Context & Student Privacy

- **Allowed minimum context:** `studyLevel`, `careerGoal`, bounded `history`, current user question, and _(future)_ authorized RAG chunk excerpts tied to the student.
- **Strictly excluded:** Full student profiles, passwords, Supabase JWTs, service-role keys, unrelated personal data, and full database rows.
- **Retention & training:** Operational logs exclude all prompt/response contents and bearer tokens. Provider adapters must disable application-side storage (`store=False` on OpenAI) and verify zero-training / retention terms before pilot traffic (applies equally to Gemini).
- **Usage monitoring:** Token/cost/performance metadata is recorded centrally by the Intelligence Service using allowlisted operational fields only; prompts, responses, tool arguments, student identifiers, credentials, and raw provider payloads are excluded. See [AI usage and cost monitoring](../ai/usage-cost-monitoring.md).

---

## 9. API Versioning Strategy

- URI versioning under `/v1` (`app/api/v1/`).
- Additive, backward-compatible changes (new optional fields/endpoints) stay inside `/v1`.
- Breaking changes (removing fields, changing types, altering auth semantics) require a new `/v2` router while `/v1` remains supported during a documented transition window.

---

## 10. Contract Testing Strategy

Tests must **not** require live Gemini or OpenAI API credentials.

| Test Case                         | Current Coverage (`apps/intelligence/tests/`)                    |
| :-------------------------------- | :--------------------------------------------------------------- |
| Valid `/health` & `/ready`        | Implemented (`tests/integration/test_api.py`)                    |
| Valid request/response schema     | Implemented (`tests/contract/test_contracts.py`)                 |
| Invalid payload / extra fields    | Implemented (`422 INVALID_INPUT`)                                |
| Missing / invalid / blank auth    | Implemented (`401 UNAUTHORIZED`)                                 |
| Unconfigured / placeholder secret | Implemented (`503 SERVICE_UNAVAILABLE`)                          |
| Unsupported agent / `system` role | Implemented (`422 INVALID_INPUT`)                                |
| Oversized payload (`>1 MB`)       | Implemented (`413 PAYLOAD_TOO_LARGE`)                            |
| Disabled / placeholder provider   | Implemented (`503 PROVIDER_NOT_CONFIGURED`)                      |
| Provider failure sanitization     | Implemented (`OpenAIProvider` mocked test)                       |
| Live NestJS ↔ FastAPI bridge      | Implemented (`pnpm test:bridge`)                                 |
| Unsupported `task` enum           | Future (with `/v1/intelligence/execute`)                         |
| Timeout (`504`) end-to-end        | Recommended addition (mock delayed upstream)                     |
| Duplicate `request_id` handling   | Future (when idempotency store is added)                         |
| OpenAPI snapshot drift check      | Recommended CI check against `intelligence-service.openapi.json` |

---

## 11. Future Streaming Design (SSE — Not Implemented)

When interactive streaming is approved, add `POST /v1/intelligence/stream` (keeping synchronous endpoints intact):

- **Transport:** Server-Sent Events (`text/event-stream`), proxied NestJS → Next.js → browser.
- **Event types:**
  - `event: start` — `{ "request_id", "agent", "status": "streaming" }`
  - `event: delta` — `{ "text": "..." }`
  - `event: done` — `{ "request_id", "status": "completed", "provider", "model", "citations": [] }`
  - `event: error` — sanitized `{ "code", "message", "request_id" }`
- **Lifecycle:** Client disconnect triggers `AbortSignal` cancellation propagated to the upstream LLM stream; NestJS persists the completed turn via `append_ai_turn` only upon receiving a valid `done` event.
