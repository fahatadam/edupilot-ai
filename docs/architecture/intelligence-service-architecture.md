# EduPilot AI Intelligence Service Architecture

> **Status:** Active Architecture & Integration Blueprint (Implemented Baseline + Clearly Marked Proposals)
> **Related Documents:**
> [Integration Contract](../api/intelligence-service-contract.md) ·
> [OpenAPI Spec](../api/openapi/README.md) ·
> [Folder Structure](./intelligence-service-structure.md) ·
> [Service Security](../security/intelligence-service-security.md) ·
> [System Architecture](./system-architecture.md) ·
> [AI Architecture](./ai-architecture.md) ·
> [AI Engine Audit](./ai-engine-audit.md) ·
> [Database Design](./database-design.md)

---

## 1. System Overview

EduPilot AI connects a **Next.js** student frontend, a **NestJS** main application backend, a private **Python/FastAPI** Intelligence Service (`apps/intelligence/`), **Supabase** platform infrastructure (Auth, PostgreSQL with RLS, Storage, and future `pgvector`), and external AI providers (**Gemini** intended primary; **OpenAI** optional implemented adapter).

### Implementation Status Key

| Status          | Meaning                                                                        |
| :-------------- | :----------------------------------------------------------------------------- |
| **Implemented** | Present in the repository and verified via automated checks / bridge probe     |
| **Placeholder** | Structural module/adapter exists without live external behavior                |
| **Proposed**    | Target contract/design documented here; **not** yet implemented                |
| **Future Work** | Deferred until concrete product workflows and governance policies are approved |

---

## 2. Diagram 1 — High-Level System Architecture

```mermaid
flowchart TB
    Student["Student"]
    Web["Next.js Frontend + Session Gateway (apps/web)"]
    Nest["NestJS Backend API (apps/backend)"]
    FastAPI["FastAPI Intelligence Service (apps/intelligence)"]

    subgraph Supabase ["Supabase Shared Platform Infrastructure"]
        Auth["Supabase Auth (RS256/ES256 JWKS)"]
        PG["PostgreSQL + RLS (append_ai_turn RPC)"]
        Storage["Supabase Storage (student-materials, uploads closed)"]
        Vec["pgvector Extension & Embeddings (Future Work)"]
    end

    subgraph IntelLayer ["Intelligence Layer (Inside FastAPI)"]
        Agents["Agents (edututor, mentor — Implemented Foundation)"]
        Providers["Provider Abstraction (ModelProvider Protocol)"]
        RAG["RAG / Document Processing / Memory (Reserved)"]
    end

    subgraph External ["External AI Providers (Outbound HTTPS Only)"]
        OpenAI["OpenAI API (Implemented Optional Adapter)"]
        Gemini["Gemini API (Placeholder / Intended Primary)"]
    end

    Student -->|"HTTPS"| Web
    Web -->|"Auth Flows (Server Client)"| Auth
    Web -->|"Same-origin Gateway -> Bearer JWT + X-Request-Id"| Nest

    Nest -->|"JWKS + /auth/v1/user Email Check"| Auth
    Nest -->|"PostgREST + Student JWT (RLS)"| PG
    Nest -->|"RPC append_ai_turn (Service Role)"| PG
    Nest -.->|"Signed Access / Upload (Future Work)"| Storage
    Nest -.->|"Scoped Vector Retrieval (Future Work)"| Vec
    Nest -->|"Private Network + TLS + Bearer Shared Secret"| FastAPI

    FastAPI --> Agents
    FastAPI --> Providers
    FastAPI -.-> RAG
    Providers -->|"Responses API (store=False, max_retries=0)"| OpenAI
    Providers -.->|"Future Primary Adapter"| Gemini
```

---

## 3. Architectural Principles

1. **Single Security & Business Boundary:** NestJS owns student identity verification, authorization, conversation ownership, quotas, and database persistence.
2. **Specialized Internal Intelligence Service:** FastAPI (`apps/intelligence/`) never serves browser traffic, holds **zero** Supabase database credentials or service-role keys, and never becomes a second application backend.
3. **Least-Privilege Context Sharing:** NestJS sends only the bounded, authorized context required for the current operation. `studentId` is used for request scoping and **never** placed into model prompts.
4. **Provider Independence:** Agents depend solely on the `ModelProvider` Protocol (`app/providers/base.py`), never on Gemini or OpenAI SDKs.
5. **Fail Closed & Never Fabricate:** Missing credentials, disabled providers, timeouts, or invalid outputs produce explicit sanitized errors — never fake assistant text.
6. **Backward Compatibility First:** Proposed endpoints (`POST /v1/intelligence/execute`) evolve additively alongside implemented endpoints (`POST /v1/agents/respond`) rather than breaking existing clients.

---

## 4. Service Responsibilities & Data Ownership

| Component            | Primary Responsibilities                                                                                                                                      | Initiates Calls To                     | Data Owned / Persisted                                      |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------- | :---------------------------------------------------------- |
| **Next.js Frontend** | Student UI, interaction/loading/error states, same-origin session gateway (`/api/backend`), HttpOnly cookies, CSRF origin checks, auth flows (`/api/auth`).   | Supabase Auth (server), NestJS API     | Ephemeral browser/UI state only (no tokens or private data) |
| **NestJS Backend**   | JWT + email-confirmed verification, student role enforcement, conversation ownership checks, profile/context retrieval, rate limiting, AI calls, persistence. | Supabase Auth/PG/Storage, FastAPI      | Orchestrates writes to PostgreSQL (no local durable DB)     |
| **FastAPI Service**  | Internal bearer auth, strict schema validation, context envelope framing, agent lookup, provider invocation, output validation, privacy-safe logging.         | External AI providers (outbound HTTPS) | Stateless — persists **nothing**                            |
| **Supabase**         | Identity (`auth.users`, JWKS), PostgreSQL + RLS (18 MVP/registration tables), `append_ai_turn` RPC, private `student-materials` bucket, future `pgvector`.    | None (passive infrastructure)          | Authoritative system of record for all application data     |

### Explicitly Forbidden Boundaries

- **Frontend → FastAPI:** Forbidden. Browsers never know `AI_ENGINE_URL`, `AI_ENGINE_SHARED_SECRET`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`.
- **FastAPI → Supabase PostgreSQL:** Forbidden in this phase. FastAPI trusts only bounded context supplied by an authenticated internal caller.
- **Unrestricted `studentId` trust:** FastAPI never treats `studentId` inside JSON as proof of student identity or permission.

---

## 5. Communication Flow & Sequence Diagrams

### 5.1 Diagram 2 — NestJS-to-FastAPI Request Sequence (Implemented Path)

```mermaid
sequenceDiagram
    autonumber
    participant Web as Next.js Gateway
    participant Nest as NestJS (AiController / AiService)
    participant DB as Supabase PostgreSQL (RLS)
    participant Client as AiEngineClient
    participant API as FastAPI (apps/intelligence)
    participant Svc as IntelligenceService
    participant LLM as ModelProvider (OpenAI / Future Gemini)

    Web->>Nest: POST /v1/ai/messages (Bearer JWT + X-Request-Id)
    Nest->>Nest: AuthGuard (JWKS + email check) + StudentThrottlerGuard (10/min)
    Nest->>DB: Verify conversation ownership & load last 20 messages + profile
    DB-->>Nest: Authorized history + study_level + career_goal
    Nest->>Client: respond(internalAiRequestSchema, requestId)
    Client->>API: POST /v1/agents/respond (Bearer AI_ENGINE_SHARED_SECRET + X-Request-Id)
    API->>API: TrustedHost (opt) -> PayloadLimit (1 MB) -> verify_backend (401/503)
    API->>API: Pydantic AgentRequest validation (422 if invalid)
    API->>Svc: respond(request) (lazy provider resolution)
    Svc->>Svc: Build untrusted JSON envelope (omits studentId)
    Svc->>LLM: generate(instructions, message, history) (timeout 45s, max_retries=0)
    LLM-->>Svc: Validated AgentResponse (content, provider, model)
    Svc-->>API: AgentResponse
    API-->>Client: 200 OK JSON + security headers + X-Request-Id
    Client->>Client: Validate internalAiResponseSchema (Zod)
    Client-->>Nest: Validated reply
    Nest->>DB: RPC append_ai_turn (Service Role, atomic FOR UPDATE)
    DB-->>Nest: Saved conversationId + assistant message
    Nest-->>Web: 200 OK JSON + X-Request-Id
```

### 5.2 Diagram 3 — Authentication & Authorization Flow

```mermaid
flowchart LR
    Req["Incoming Student Request"] --> GW{"Next.js Gateway"}
    GW -->|"Origin invalid / preview mode"| DenyGW["403 / 503"]
    GW -->|"No session / unverified email"| DenyAuth["401 / 403"]
    GW -->|"Valid HttpOnly session"| NestAuth{"NestJS AuthGuard"}

    NestAuth -->|"Bad RS256/ES256 JWT or unverified email"| DenyJWT["401 UNAUTHORIZED"]
    NestAuth -->|"Role != student"| DenyRole["403 FORBIDDEN"]
    NestAuth -->|"Verified student UUID"| Own{"RLS + Ownership Check"}

    Own -->|"Conversation missing or wrong owner/agent"| DenyOwn["404 NOT_FOUND"]
    Own -->|"Authorized context loaded"| S2S{"FastAPI verify_backend"}

    S2S -->|"Missing / bad AI_ENGINE_SHARED_SECRET"| DenyS2S["401 UNAUTHORIZED"]
    S2S -->|"Server secret unconfigured / placeholder"| FailClosed["503 SERVICE_UNAVAILABLE"]
    S2S -->|"Valid internal service credential"| Run["Schema Validation (422) -> Intelligence Execution"]
```

### 5.3 Diagram 4 — Error-Handling Flow

```mermaid
flowchart TD
    Call["NestJS AiEngineClient calls FastAPI"] --> Net{"Network / Timeout?"}
    Net -->|"Abort / Timeout (55s)"| E504["NestJS throws 504 GatewayTimeoutException"]
    Net -->|"Connection refused / DNS error"| E502Net["NestJS throws 502 BadGatewayException"]
    Net -->|"HTTP Response received"| Status{"HTTP Status?"}

    Status -->|"413 Payload Too Large"| E413["FastAPI returns 413 PAYLOAD_TOO_LARGE -> NestJS maps 502"]
    Status -->|"401 Unauthorized Service"| E401["FastAPI returns 401 UNAUTHORIZED -> NestJS maps 502 (config alert)"]
    Status -->|"422 Validation Error"| E422["FastAPI returns 422 INVALID_INPUT -> NestJS maps 502 (contract bug)"]
    Status -->|"503 Provider / Secret Unavailable"| E503["FastAPI returns 503 -> NestJS throws 503 ServiceUnavailableException"]
    Status -->|"502 Provider Unavailable / 500"| E502Prov["FastAPI returns 502/500 -> NestJS throws 502 BadGatewayException"]
    Status -->|"200 OK"| Zod{"Matches internalAiResponseSchema?"}

    Zod -->|"Invalid / empty / malformed JSON"| E502Zod["NestJS throws 502 BadGatewayException"]
    Zod -->|"Valid"| Persist["Atomic RPC append_ai_turn -> Return 200 OK"]

    E504 & E502Net & E413 & E401 & E422 & E503 & E502Prov & E502Zod --> NoWrite["Do NOT persist assistant message"]
```

---

## 6. Security Boundaries & Data Ownership

- **Service-to-service authentication:** Constant-time shared bearer secret (`AI_ENGINE_SHARED_SECRET`, ≥32 chars, placeholders rejected). Production traffic requires private networking plus TLS/mTLS.
- **Database isolation:** NestJS executes reads with the student's JWT so PostgreSQL RLS always applies. `SUPABASE_SERVICE_ROLE_KEY` is confined in code to `DatabaseService.forAiWrites()` (`rpc/append_ai_turn`).
- **Prompt safety:** Student context, history, and future RAG chunks are serialized inside a JSON user-message envelope — never interpolated into system instructions.
- **Privacy-safe observability:** Structured logs emit only allowlisted HTTP fields and operational AI usage metadata (provider/model, non-sensitive attribution, latency/TTFT, token counts, estimated costs, outcomes, retry/streaming/tool metadata). Prompts, messages, responses, documents, tool arguments, student identifiers, credentials, and raw provider payloads are never logged. See [AI usage and cost monitoring](../ai/usage-cost-monitoring.md).

See [Intelligence Service Security](../security/intelligence-service-security.md) for full environment separation, `.gitignore`, header, and rotation details.

---

## 7. Scalability & Future Extension Strategy

- **Horizontal scaling:** FastAPI is completely stateless; multiple replicas scale independently behind private load balancing. Move NestJS rate limiting (`StudentThrottlerGuard`) to shared Redis before scaling NestJS horizontally.
- **Additive contract evolution:** New capabilities extend `/v1` with optional fields or new endpoints (`/v1/intelligence/execute`, `/v1/intelligence/stream`) without breaking existing `POST /v1/agents/respond`.
- **Planned ecosystem growth (Future Work):**
  - **Gemini Primary Adapter:** Implement `app/providers/adapters/gemini.py` behind `ModelProvider`.
  - **New Agents:** Register `academic_assistant`, `learning_support`, and future agents (`edupilot_mentor` alias/migration) in `app/agents/registry.py`.
  - **RAG & Document Intelligence:** Async ingestion workers + `pgvector` inside Supabase PostgreSQL with mandatory `student_id` RLS filters, verifiable source citations, and separation of retrieved evidence from generated text.
  - **Memory & Evaluation:** Student-controlled opt-in memory (never silently persisting sensitive facts) and synthetic/consented evaluation suites.
  - **Streaming:** Optional SSE endpoint documented in [Integration Contract](../api/intelligence-service-contract.md#11-future-streaming-design-sse).
