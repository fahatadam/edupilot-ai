# AI Request Lifecycle and Error Handling

> **Status:** Architecture Specification (Current MVP + Proposed RAG Extensions Clearly Marked)
> **Last Updated:** December 2026
> **Parent Blueprint:** [Intelligence System Architecture](./intelligence-system-architecture.md)
> **Related Documents:**
> [Service Responsibilities](./service-responsibilities.md) ·
> [Intelligence Engine Components](./intelligence-engine-components.md) ·
> [Security and Trust Boundaries](./security-and-trust-boundaries.md) ·
> [API Documentation](./api-documentation.md)

This document traces the complete lifecycle of an AI request in **EduPilot AI** using the reference scenario:

> **Scenario:** A student logs into EduPilot AI, opens **EduTutor**, submits a question about an uploaded lecture note, and receives an AI-generated explanation.

Steps marked **(Implemented)** operate today in `connected` mode. Steps marked **(Proposed)** represent the target RAG-enabled workflow and are not yet implemented in the repository.

---

## 1. End-to-End Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student
    participant Browser as Next.js Browser UI
    participant Gateway as Next.js Session Gateway
    participant Auth as Supabase Auth
    participant Nest as NestJS Backend API
    participant DB as Supabase PostgreSQL (RLS)
    participant Vec as pgvector (Proposed)
    participant Engine as FastAPI Intelligence Engine
    participant LLM as Gemini Adapter (Proposed Primary)

    Student->>Browser: Login & open EduTutor, ask question about lecture note
    Browser->>Gateway: POST /api/backend/v1/ai/messages (HttpOnly cookie)
    Gateway->>Gateway: Check Origin, preview mode, allowlist, 40 KB JSON cap
    Gateway->>Auth: getUser() + verify email_confirmed_at + getSession()
    Auth-->>Gateway: Verified session access token
    Gateway->>Nest: POST /v1/ai/messages (Bearer JWT + X-Request-Id)

    Nest->>Auth: Verify ES256/RS256 JWKS + /auth/v1/user confirmed email
    Auth-->>Nest: Verified student identity (sub UUID, role=student)
    Nest->>Nest: StudentThrottlerGuard (10 req/min) + ZodPipe (aiRequestSchema)
    Nest->>DB: Check conversation ownership (if conversationId) & fetch last 20 messages
    Nest->>DB: Fetch minimal student profile (study_level, career_goal)
    Nest->>Vec: (Proposed) Retrieve top-K chunks filtered by student_id + document_id
    Vec-->>Nest: (Proposed) Authorized chunk excerpts + doc metadata

    Nest->>Nest: Build bounded internalAiRequestSchema payload
    Nest->>Engine: POST /v1/agents/respond (Bearer AI_ENGINE_SHARED_SECRET + X-Request-Id)
    Engine->>Engine: PayloadLimitMiddleware (1 MB), correlation ID, compare_digest auth
    Engine->>Engine: Strict Pydantic validation (AgentRequest, extra=forbid)
    Engine->>Engine: Resolve AGENTS["edututor"], append untrusted-data policy
    Engine->>Engine: Serialize context, question & (proposed) chunks in user JSON envelope
    Engine->>LLM: Generate response (timeout 45s, max_retries=0, store=False equivalent)
    LLM-->>Engine: Generated explanation + model metadata (+ proposed usage metrics)
    Engine->>Engine: Validate AgentResponse (1..12000 chars, non-empty)
    Engine-->>Nest: 200 OK { content, provider, model }

    Nest->>Nest: Validate internalAiResponseSchema
    Nest->>DB: RPC append_ai_turn (service_role, row lock FOR UPDATE, atomic pair)
    DB-->>Nest: { conversationId, message: { id, role, content, created_at } }
    Nest-->>Gateway: 200 OK + X-Request-Id
    Gateway-->>Browser: 200 OK (Cache-Control: no-store)
    Browser-->>Student: Render explanation (+ proposed source citations)
```

---

## 2. Stage-by-Stage Lifecycle Breakdown

|  #  | Stage                                       | Owning Service                                       |                        Status                         | Data Exchanged                                                                                                                                                                         | Security & Integrity Checks                                                                                                                                                                         |
| :-: | :------------------------------------------ | :--------------------------------------------------- | :---------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1  | Student authenticates via `/api/auth/login` | Next.js + Supabase Auth                              |                    **Implemented**                    | Email + password submitted over HTTPS; server sets HttpOnly cookies (`SameSite=Lax`, `Secure` in prod).                                                                                | Password never stored in app DB or browser storage; `rememberMe` controls session vs. 30-day persistence; email confirmation required.                                                              |
|  2  | Browser submits EduTutor question           | Next.js Browser UI                                   |                    **Implemented**                    | `{ agent: "edututor", message, conversationId? }` (+ proposed `documentIds?`) with HttpOnly cookie attached automatically.                                                             | Zero access tokens in JS state/`localStorage`; no `studentId` accepted from client; preview mode refuses network call.                                                                              |
|  3  | Gateway validates & forwards                | Next.js Session Gateway                              |                    **Implemented**                    | Reads JSON (max 40,000 UTF-8 bytes), checks `serverAuth()`, forwards `Authorization: Bearer <jwt>` and generated UUID `X-Request-Id`.                                                  | Same-origin check on mutations; regex path allowlist; rejects unverified email (`403 EMAIL_NOT_VERIFIED`); 65 s upstream timeout; `Cache-Control: no-store`.                                        |
|  4  | NestJS verifies identity & role             | NestJS (`AuthGuard`, `TokenVerifier`)                |                    **Implemented**                    | Extracts Bearer JWT; verifies against Supabase JWKS (`RS256`/`ES256`), then calls `/auth/v1/user`.                                                                                     | Checks `issuer`, `audience=authenticated`, `exp`, UUID `sub`, `app_metadata.role === 'student'`, and non-null `email_confirmed_at`. Fails closed if Auth is unreachable.                            |
|  5  | Rate limit & input validation               | NestJS (`StudentThrottlerGuard`, `ZodPipe`)          |                    **Implemented**                    | Request payload validated against `aiRequestSchema` (`agent`, `message` 1–8000 chars, optional UUID `conversationId`).                                                                 | Quota keyed by `student:<uuid>` (10 req/min on `/v1/ai/messages`, 60 req/min global); unknown fields rejected (`strict()`).                                                                         |
|  6  | Ownership check & context load              | NestJS (`AiService`, `StudentsService`)              |                    **Implemented**                    | Reads `ai_conversations`, last 20 `ai_messages` (reversed into chronological order), and `student_profiles` (`study_level`, `career_goal`).                                            | Queries use student JWT under PostgreSQL RLS **plus** explicit `student_id=eq.<id>` predicates; verifies `thread.agent === data.agent` (`404` on mismatch).                                         |
|  7  | Authorized document chunk retrieval         | NestJS + PostgreSQL `pgvector`                       |                     **Proposed**                      | Query embedding or hybrid search scoped to `student_id` and requested `document_id`(s) with `status = 'ready'`.                                                                        | Mandatory RLS + ownership filter; hard chunk count and token cap; never returns chunks from other students or unready/failed uploads.                                                               |
|  8  | Prepare bounded internal payload            | NestJS (`AiEngineClient`)                            |                    **Implemented**                    | `{ studentId, agent, message, history[<=20], context }` (+ proposed `references[]`) validated with `internalAiRequestSchema`.                                                          | Re-validates outbound schema before network send; `studentId` is used for request scoping only.                                                                                                     |
|  9  | Authenticated internal dispatch             | NestJS → FastAPI                                     |                    **Implemented**                    | `POST /v1/agents/respond` with `Authorization: Bearer <AI_ENGINE_SHARED_SECRET>` and `X-Request-Id`.                                                                                   | Private network + TLS in production; 55 s timeout (`AI_TIMEOUT_MS`); never sends user JWT or `SUPABASE_SERVICE_ROLE_KEY`.                                                                           |
| 10  | Internal ingress & auth validation          | FastAPI (`PayloadLimitMiddleware`, `verify_backend`) |                    **Implemented**                    | Raw HTTP stream checked (max 1,000,000 bytes), correlation UUID attached, Bearer secret checked via `secrets.compare_digest`.                                                          | Rejects missing/invalid secret (`401`) or unconfigured secret (`503`); disables OpenAPI docs in production; logs no payload contents.                                                               |
| 11  | Schema & agent resolution                   | FastAPI (`AgentRequest`, `AGENTS`)                   |                    **Implemented**                    | Strict Pydantic parsing (`extra="forbid"`, forbids `system` role in `history`); looks up `edututor` definition in `AGENTS`.                                                            | Unknown agent or extra field returns `422 INVALID_INPUT`; instructions remain immutable Python constants.                                                                                           |
| 12  | Context framing & RAG grounding             | FastAPI (`AgentService`)                             |              **Partial** (RAG Proposed)               | Appends untrusted-data policy to system instructions; JSON-serializes `student_context`, `student_message`, and _(proposed)_ `reference_chunks` into a **user-role** message envelope. | `studentId` excluded from provider prompt; student goals, history, and uploaded lecture text **never** enter system instructions.                                                                   |
| 13  | Provider selection & invocation             | FastAPI (`build_provider`, `ModelProvider`)          | **Partial** (`openai` implemented; `gemini` proposed) | Calls normalized `provider.generate(instructions, message, history)`. Intended primary: `GeminiProvider` (proposed). Current optional adapter: `OpenAIProvider`.                       | `max_retries=0` prevents duplicate billing; bounded timeout (45 s default); output token cap (2,000 on OpenAI); zero provider-side conversation storage (`store=False` equivalent where supported). |
| 14  | Response validation & structuring           | FastAPI (`AgentResponse`)                            |                    **Implemented**                    | Validates `{ content (1..12000 non-empty trimmed), provider, model }` (+ proposed `citations[]`, `usage`).                                                                             | Empty or oversized output raises `ValidationError` → `502 PROVIDER_UNAVAILABLE`. Proposed validator will also verify returned citation IDs match supplied chunk IDs.                                |
| 15  | Return to NestJS & validate                 | FastAPI → NestJS (`AiEngineClient`)                  |                    **Implemented**                    | JSON response validated against `internalAiResponseSchema` (Zod) + `X-Request-Id` header.                                                                                              | Rejects malformed upstream JSON with `502 BadGatewayException`; preserves sanitized error semantics.                                                                                                |
| 16  | Atomic persistence                          | NestJS → PostgreSQL (`append_ai_turn`)               |                    **Implemented**                    | Calls `rpc/append_ai_turn` with `SUPABASE_SERVICE_ROLE_KEY`, storing user message + assistant reply sequentially (`FOR UPDATE` row lock).                                              | RPC verifies `auth.role() = 'service_role'`, checks `(id, student_id, agent)` ownership, assigns `sequence` atomically, and executes **only after** valid AI generation succeeds.                   |
| 17  | Return & display                            | NestJS → Next.js → Browser                           |                    **Implemented**                    | Returns `{ conversationId, message: { id, role, content, created_at } }` (+ proposed validated citations).                                                                             | `Cache-Control: no-store`; rendered as plain/sanitized markdown (no raw dangerous HTML injection); source references visibly labeled as lecture-note excerpts.                                      |

---

## 3. Error and Failure Handling Flows

All services return a unified sanitized error envelope so internal stack traces, secrets, and prompts never leak to students:

```json
{
  "error": {
    "code": "SERVICE_UNAVAILABLE",
    "message": "AI generation is not available. The model provider or conversation storage needs configuration.",
    "requestId": "uuid-correlation-id"
  }
}
```

| Failure Scenario                                                                               | Detecting Layer                                                                                    | HTTP Status & Error Code                                               | System Behavior & Persistence                                                                     | User-Facing Result                                                |
| :--------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------- |
| **Authentication failure** (expired, missing, HS256, unverified email)                         | Next.js Gateway or NestJS `AuthGuard` / `TokenVerifier`                                            | `401 UNAUTHORIZED` (or `403 EMAIL_NOT_VERIFIED` / `FORBIDDEN`)         | Request stops before hitting DB or FastAPI. No records read or written.                           | Prompts student to sign in again or verify their email address.   |
| **Unauthorized conversation access** (wrong student UUID or wrong agent type)                  | NestJS `AiService.owned()` + PostgreSQL RLS                                                        | `404 NOT_FOUND`                                                        | Returns `404` (does not leak whether another student owns that UUID). No history sent to FastAPI. | Shows "Conversation not found."                                   |
| **Invalid request** (empty message, >8,000 chars, extra fields like `studentId`, bad UUID)     | Next.js `readJsonBody` or NestJS `ZodPipe` / `ParseUUIDPipe` (or FastAPI `RequestValidationError`) | `400 INVALID_INPUT` (or `413 PAYLOAD_TOO_LARGE` / `422 INVALID_INPUT`) | Rejected before calling upstream AI engine; prompt contents never echoed in error text or logs.   | Clear validation message instructing user to adjust input.        |
| **Rate-limit exceeded** (>10 AI requests/min or >60 API requests/min)                          | NestJS `StudentThrottlerGuard`                                                                     | `429 RATE_LIMITED`                                                     | Blocked per verified `student:<uuid>` before calling PostgreSQL history or FastAPI.               | Friendly cooldown message asking student to wait before retrying. |
| **FastAPI unavailable** (container down, DNS failure, connection refused)                      | NestJS `AiEngineClient`                                                                            | `502 UPSTREAM_ERROR` (`BadGatewayException`)                           | Network error caught cleanly; `append_ai_turn` is **not** called; zero partial messages saved.    | "AI service is temporarily unavailable."                          |
| **AI provider not configured** (`MODEL_PROVIDER=disabled`, missing key/model)                  | FastAPI `build_provider` → NestJS `AiEngineClient`                                                 | `503 SERVICE_UNAVAILABLE` (`PROVIDER_NOT_CONFIGURED` mapped cleanly)   | No text fabricated; zero DB writes.                                                               | Clear message that AI generation is not configured yet.           |
| **AI provider unavailable** (Gemini/OpenAI 5xx, auth error, quota exhausted)                   | FastAPI adapter (`ProviderUnavailable`) → NestJS                                                   | `502 UPSTREAM_ERROR`                                                   | Raw SDK error sanitized; `max_retries=0` prevents billing spikes; zero DB writes.                 | "AI service could not complete the request."                      |
| **AI request timeout** (>45 s in FastAPI, >55 s in NestJS, >65 s in Next.js)                   | Adapter / `AbortSignal.timeout`                                                                    | `504 UPSTREAM_TIMEOUT` (`GatewayTimeoutException`)                     | Request aborted cleanly; client HTTP pool closed in `finally`; zero DB writes.                    | "AI response timed out. Please try again."                        |
| **Empty or invalid AI response** (empty string, >12,000 chars, missing fields, malformed JSON) | FastAPI `AgentResponse` validation and/or NestJS `internalAiResponseSchema`                        | `502 UPSTREAM_ERROR`                                                   | Rejected by schema validator in **both** FastAPI and NestJS (defense in depth); never persisted.  | "AI service returned an invalid response."                        |

> **Implementation Gap Note (Observed in Code):** Currently, `apps/backend/src/integrations/ai-engine/ai-engine.client.ts` maps all non-`503` FastAPI HTTP errors (including `401`, `413`, `422`, and `500`) to `502 BadGatewayException`. Distinguishing misconfiguration (`401`/`403`) and contract bugs (`413`/`422`) in internal operational logs (while keeping client-facing messages sanitized) is tracked as a P1 remediation in [Intelligence System Architecture](./intelligence-system-architecture.md#7-identified-architectural-gaps--implementation-priorities).

---

## 4. Timeout Budget Alignment

Strict cascading timeouts prevent hung upstream sockets from exhausting worker pools:

```text
Browser fetch  →  Next.js Gateway (65,000 ms)
                     →  NestJS AiEngineClient (55,000 ms via AI_TIMEOUT_MS)
                           →  FastAPI LLM Provider (45,000 ms via MODEL_TIMEOUT_SECONDS)
```

Each outer layer waits longer than its inner layer so errors propagate deterministically from inside out with accurate `504`/`502` statuses and correlation IDs. Database calls in NestJS use an independent `10,000 ms` timeout (`AbortSignal.timeout(10000)` in `database.service.ts`).
