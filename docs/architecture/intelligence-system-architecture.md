# EduPilot AI — Intelligence System Architecture

> **Status:** Architectural Blueprint (Design Only — No Code Implemented)
> **Last Updated:** December 2026
> **Primary Branch Context:** `feat/intelligence-system-architecture`
> **Related Documents:**
> [Service Responsibilities](./service-responsibilities.md) ·
> [AI Request Lifecycle](./ai-request-lifecycle.md) ·
> [Intelligence Engine Components](./intelligence-engine-components.md) ·
> [Security and Trust Boundaries](./security-and-trust-boundaries.md) ·
> [System Architecture](./system-architecture.md) ·
> [AI Architecture](./ai-architecture.md) ·
> [AI Engine Audit](./ai-engine-audit.md) ·
> [API Documentation](./api-documentation.md) ·
> [Database Design](./database-design.md) ·
> [Security Guidelines](../security/security-guidelines.md)

---

## 1. Purpose and Scope

This document defines the complete target intelligence system architecture for **EduPilot AI**, covering how the Next.js frontend, NestJS backend API, Python/FastAPI AI intelligence engine, Supabase platform services (Auth, PostgreSQL, Storage, and future `pgvector`), external AI providers (**Gemini** as the intended primary provider via a provider-independent abstraction), and optional background processing infrastructure work together.

### Implementation Status Legend

Every component in this architecture blueprint is explicitly classified so that planned capabilities are never mistaken for deployed functionality:

| Badge                    | Meaning                                                                                                                                                                    |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Implemented**          | Exists in repository source code with working contracts/tests (runtime verification limits documented in [foundation verification](../testing/foundation-verification.md)) |
| **Partial / Foundation** | Structural boundary, schema, or limited implementation exists; key capabilities remain deferred                                                                            |
| **Placeholder**          | Empty directory or TypeScript interface stub exists without active logic                                                                                                   |
| **Proposed**             | Target design specified by this blueprint; requires separate implementation PRs                                                                                            |

---

## 2. Repository Inspection Summary (Current vs. Proposed)

A direct inspection of the monorepo (`apps/web`, `apps/backend`, `apps/ai-engine`, `packages/validators`, `supabase/`, `infrastructure/docker/`, and `docs/`) establishes the exact baseline:

| Area                                         | Current Status           | Grounded Repository Evidence                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :------------------------------------------- | :----------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js same-origin session gateway          | **Implemented**          | `apps/web/app/api/backend/[...path]/route.ts` enforces allowlisted `/v1/*` paths, same-origin mutations, email confirmation, 40 KB body limits, and HttpOnly session forwarding. Default mode is `NEXT_PUBLIC_APP_MODE=preview`.                                                                                                                                                                                                                |
| Auth & registration flows                    | **Implemented**          | `apps/web/app/api/auth/[action]/route.ts`, `supabase/migrations/202611080001_registration_profiles.sql`, AES-256-GCM encrypted `AUTH_FLOW_SECRET` cookies.                                                                                                                                                                                                                                                                                      |
| NestJS API & security boundary               | **Implemented**          | Global `AuthGuard` (`RS256`/`ES256` JWKS + `/auth/v1/user` email-confirmed check), `StudentThrottlerGuard` (60/min global, 10/min AI), `ApiExceptionFilter`, Helmet, strict `WEB_ORIGIN` CORS, URI versioning `/v1`.                                                                                                                                                                                                                            |
| Supabase MVP schema & RLS                    | **Implemented**          | 5 migrations in `supabase/migrations/` covering 18 MVP/registration tables with RLS enabled, `append_ai_turn` service-role RPC, and private `student-materials` bucket (read policy only; uploads closed).                                                                                                                                                                                                                                      |
| FastAPI AI engine core                       | **Implemented**          | `apps/ai-engine/app/main.py`, `api/routes.py` (`/health`, `/v1/agents/respond`), constant-time shared secret auth (`core/tokens.py`), placeholder/whitespace secret rejection (`core/config.py`), `PayloadLimitMiddleware` (1 MB, preserves valid `X-Request-Id`), strict Pydantic schemas (`schemas/agents.py`), JSON operational logging with third-party HTTP/SDK loggers clamped to `WARNING`. See [AI Engine Audit](./ai-engine-audit.md). |
| Registered agents (`edututor`, `mentor`)     | **Partial / Foundation** | Immutable instruction definitions in `app/agents/edututor/agent.py` and `app/agents/mentor/agent.py` registered in `app/agents/registry.py`. No tool execution, multi-step state, or RAG retrieval yet.                                                                                                                                                                                                                                         |
| LLM Provider Abstraction                     | **Partial / Foundation** | `app/llm/provider.py` (`ModelProvider` Protocol), `app/llm/factory.py`, and `app/llm/openai_provider.py` (`AsyncOpenAI` Responses API, `store=False`, `max_retries=0`, `max_output_tokens=2000`). **Gemini adapter is not implemented** (`model_provider` allows only `disabled` or `openai`).                                                                                                                                                  |
| RAG, Document Processing, Memory, Evaluation | **Placeholder**          | `app/rag/`, `app/document_processing/`, `app/memory/`, `app/evaluation/`, and `app/agents/future/` contain empty `__init__.py` files only.                                                                                                                                                                                                                                                                                                      |
| Vector database (`pgvector`)                 | **Proposed**             | Not enabled in any migration yet (only `pgcrypto` is installed in `202611060001_mvp_schema.sql`). No document or chunk embedding tables exist.                                                                                                                                                                                                                                                                                                  |
| Document uploads                             | **Partial / Foundation** | `uploadPolicy` / `validateUpload` in `packages/validators/src/index.ts` and closed private bucket `student-materials` (10 MB, PDF/TXT/CSV). Server-side upload endpoints, magic-byte inspection, malware scanning, and extraction do not exist yet.                                                                                                                                                                                             |
| Background jobs / queues                     | **Placeholder**          | `apps/backend/src/queues/contracts.ts` defines `JobKind` (`document-ingestion`, `notification-delivery`) and `JobDispatcher`. `apps/backend/src/events/contracts.ts` defines `StudentProfileCompleted`. No Redis, Celery, or worker process is active.                                                                                                                                                                                          |
| Token/cost accounting                        | **Proposed**             | `ai_messages` stores `provider` and `model` only. `AgentResponse` does not yet return token usage or cost metrics.                                                                                                                                                                                                                                                                                                                              |
| Shared rate limiting                         | **Proposed**             | Rate limiters in NestJS and Next.js are process-local. Multi-replica deployments require a shared store (e.g., Redis).                                                                                                                                                                                                                                                                                                                          |

---

## 3. High-Level System Architecture

EduPilot AI separates user interaction, application security/business logic, AI orchestration, and data persistence into clear, independently deployable services inside a single pnpm/Turborepo monorepo.

### Diagram 1: High-Level System Architecture

```mermaid
flowchart TB
    subgraph ClientTier ["Client Tier (Untrusted Browser)"]
        Browser["Student Browser (Next.js UI / React 19)"]
    end

    subgraph EdgeTier ["Web & Session Gateway Tier"]
        NextGW["Next.js App Router + Session Gateway (/api/backend, /api/auth)"]
    end

    subgraph AppTier ["Application Security & Business Logic Tier"]
        NestAPI["NestJS REST API (/v1/*)"]
    end

    subgraph PrivateAITier ["Private Internal AI Tier (No Public Ingress)"]
        FastAPI["FastAPI Intelligence Engine (/v1/agents/respond)"]
        Worker["Background Worker (Proposed: Celery / Queue Consumer)"]
        Broker["Redis Queue / Shared Limiter (Proposed)"]
    end

    subgraph DataTier ["Supabase Platform (Managed Data & Auth)"]
        SupaAuth["Supabase Auth (JWKS ES256/RS256)"]
        SupaPG["Supabase PostgreSQL (RLS Enforced)"]
        SupaVec["pgvector Extension & Embeddings (Proposed)"]
        SupaStorage["Supabase Storage (student-materials Bucket)"]
    end

    subgraph ExternalAI ["External AI Providers (Outbound HTTPS Only)"]
        ProviderAbs["Provider Abstraction Layer (Inside FastAPI)"]
        Gemini["Gemini API (Proposed Primary Provider)"]
        OpenAI["OpenAI API (Implemented Optional Adapter)"]
    end

    Browser -->|"Same-origin HTTPS + HttpOnly Cookies"| NextGW
    NextGW -->|"Auth Flows (Server Client)"| SupaAuth
    NextGW -->|"Server-side Bearer JWT + X-Request-Id"| NestAPI

    NestAPI -->|"JWKS + /auth/v1/user Email Check"| SupaAuth
    NestAPI -->|"PostgREST + Student JWT (RLS)"| SupaPG
    NestAPI -->|"RPC append_ai_turn (Service Role)"| SupaPG
    NestAPI -.->|"Signed Upload / Read URLs (Proposed)"| SupaStorage
    NestAPI -.->|"Scoped Authorized Chunks (Proposed)"| SupaVec
    NestAPI -.->|"Enqueue Ingestion Jobs (Proposed)"| Broker
    NestAPI -->|"Internal Auth (Bearer Shared Secret + TLS)"| FastAPI

    Broker -.->|"Consume Async Jobs (Proposed)"| Worker
    Worker -.->|"Fetch Validated Material (Proposed)"| SupaStorage
    Worker -.->|"Chunk, Embed, Store Metadata (Proposed)"| SupaVec
    Worker -.->|"Update Document Status (Proposed)"| SupaPG
    Worker -.->|"Embedding Calls (Proposed)"| ProviderAbs

    FastAPI -->|"Invoke Selected Adapter"| ProviderAbs
    ProviderAbs -.->|"Generate / Embed (Proposed)"| Gemini
    ProviderAbs -->|"Responses API (store=False)"| OpenAI
```

### Component Purposes and Communication Rules

| Component                                  | Primary Purpose                                                                                                                                       | Allowed Direct Callers                                                                  | Strictly Forbidden Connections                                                                                                                                |
| :----------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Next.js Frontend & Gateway**             | Renders UI, manages HttpOnly cookies via server actions/routes, proxies allowlisted `/v1/*` requests to NestJS.                                       | Student browsers                                                                        | Never calls FastAPI directly; never accesses `SUPABASE_SERVICE_ROLE_KEY`, `AI_ENGINE_SHARED_SECRET`, or LLM keys; never writes AI tables directly.            |
| **NestJS Backend API**                     | Central security boundary, identity verifier, authorization engine, business orchestrator, RLS database client, and AI caller.                        | Next.js session gateway (and authorized internal webhooks if added later)               | Never exposes internal secrets to clients; never executes uploaded/student code.                                                                              |
| **FastAPI Intelligence Engine**            | Stateless AI orchestration, agent selection, prompt assembly, provider abstraction, output validation, and future RAG/eval coordination.              | NestJS backend only (over private network + TLS)                                        | Never accepts browser traffic; holds **no** Supabase database credentials or service-role key in this phase; never makes independent authorization decisions. |
| **Supabase Auth**                          | Identity authority, password hashing, email verification, recovery OTP/PKCE, asymmetric JWT signing (`RS256`/`ES256`).                                | Next.js server Auth client, NestJS JWKS & user verification                             | Never accepts user-editable `user_metadata` for privilege escalation (`app_metadata` only).                                                                   |
| **Supabase PostgreSQL**                    | Authoritative system of record for profiles, catalogue, courses, portfolios, conversations, messages, and (future) document metadata/memories.        | NestJS (via PostgREST with student JWT or scoped service-role RPC)                      | Never queried directly from browser JavaScript or FastAPI.                                                                                                    |
| **Supabase Storage**                       | Private object storage (`student-materials` bucket) for validated academic files (PDF/TXT/CSV, 10 MB cap).                                            | NestJS (short-lived signed URLs/stream validation) and future isolated ingestion worker | Never serves uploaded student files publicly or executes them.                                                                                                |
| **pgvector (Proposed)**                    | Vector similarity index inside PostgreSQL co-located with relational ownership metadata and RLS.                                                      | NestJS (authorized retrieval RPCs) and future ingestion worker                          | Never stores embeddings without `student_id` and `document_id` ownership columns; never runs unfiltered global similarity searches.                           |
| **Provider Abstraction & Gemini / OpenAI** | Decouples agents and orchestration from vendor SDKs; Gemini is the intended primary provider, OpenAI is the currently implemented optional adapter.   | FastAPI intelligence engine (and future embedding worker)                               | Never invoked from browser or NestJS directly; never receives student UUIDs or secrets inside prompt text.                                                    |
| **Redis + Celery / Queue (Proposed)**      | Durable asynchronous execution for document ingestion, chunking, embedding, and notification delivery; optional shared rate limiting across replicas. | NestJS (producer) and background worker (consumer)                                      | Not required for synchronous chat MVP; introduced only when async workflows are built.                                                                        |

---

## 4. Why Key Architectural Decisions Were Made

### 4.1 Why NestJS Owns Authorization and Database Access (Not FastAPI)

1. **Single Security Boundary:** Centralizing JWT verification, confirmed-email checks, role enforcement, conversation ownership checks, and RLS propagation in NestJS eliminates duplicated security logic across TypeScript and Python.
2. **Least Privilege for AI Code:** AI engines run complex prompt construction, external SDKs, and future document parsers. Keeping database credentials and `SUPABASE_SERVICE_ROLE_KEY` completely out of FastAPI prevents a parsing bug, dependency vulnerability, or prompt-injection chain from gaining direct database access.
3. **Clear Separation of Concerns:** NestJS handles _application business logic_ (who owns what, quotas, billing/usage caps, persistence, API contracts). FastAPI handles _intelligence logic_ (which agent instructions apply, how context is formatted, which LLM adapter runs, how outputs are validated and evaluated).
4. **Independent Deployability & Scaling:** FastAPI can scale horizontally on CPU/async-IO profiles suited to streaming LLM/embedding workloads without holding PostgreSQL connection pools.

### 4.2 Why pgvector Inside Supabase PostgreSQL (Instead of a Separate Vector DB)

- **Unified Ownership & RLS:** Co-locating embeddings with `student_documents` and `ai_conversations` lets PostgreSQL enforce strict `student_id = auth.uid()` RLS policies and atomic `ON DELETE CASCADE` when a student deletes a document or account.
- **Lower Operational Overhead:** One database backup, migration pipeline, and secret boundary fits the pilot stage without adding a dedicated Pinecone/Qdrant/Weaviate vendor dependency.
- **Future Escape Hatch:** If vector scale ever exceeds PostgreSQL comfort limits, the retrieval interface inside FastAPI/NestJS abstracts the backing store.

### 4.3 Why Gemini as Primary Provider Behind a Protocol Abstraction

- **Cost & Context Window Fit:** Gemini models are well suited to educational explanations, long lecture notes, and structured multimodal/academic tasks at competitive pricing for Nigerian university pilot budgets.
- **Zero Orchestration Lock-In:** `ModelProvider` (`Protocol`) isolates agents from vendor SDKs (`google-genai`, `openai`). Switching providers, running A/B evaluations, or supporting fallback models requires only a configuration change and a new adapter—never rewriting agents.
- **Preserved Existing Work:** Keeping the existing `OpenAIProvider` adapter alongside the proposed `GeminiProvider` preserves backward compatibility and enables objective side-by-side evaluations.

### 4.4 Why Defer Redis/Celery Until Needed

- Current MVP chat turns are synchronous, bounded (`AI_TIMEOUT_MS=55000`, `MODEL_TIMEOUT_SECONDS=45`), and protected by `max_retries=0`.
- Introducing Redis/Celery before document ingestion or notification delivery exists adds operational cost, failure modes, and deployment complexity with zero user value.
- Existing contracts (`apps/backend/src/queues/contracts.ts`) reserve the clean extension seam for Phase 2+ asynchronous ingestion.

---

## 5. High-Level Request, RAG, and Component Diagrams

The remaining three required diagrams are maintained in their dedicated focused documents and embedded here as cross-references for quick end-to-end reading:

### Diagram 2: AI Request Sequence Diagram (Preview — Full Details in [AI Request Lifecycle](./ai-request-lifecycle.md))

```mermaid
sequenceDiagram
    autonumber
    participant S as Student Browser
    participant W as Next.js Gateway
    participant N as NestJS API
    participant A as Supabase Auth
    participant P as Supabase PostgreSQL (RLS)
    participant F as FastAPI Engine
    participant M as LLM Provider (Gemini / OpenAI)

    S->>W: POST /api/backend/v1/ai/messages (HttpOnly cookie)
    W->>W: Verify same-origin, path allowlist, 40 KB cap
    W->>A: Verify user session & confirmed email
    W->>N: POST /v1/ai/messages (Bearer JWT + X-Request-Id)
    N->>A: Verify RS256/ES256 JWKS + /auth/v1/user email check
    N->>N: Check StudentThrottlerGuard (10 req/min) & ZodPipe
    N->>P: Verify conversation ownership & fetch history (max 20) + profile
    N->>N: (Proposed) Fetch authorized document chunks (RLS scoped)
    N->>F: POST /v1/agents/respond (Bearer Shared Secret + bounded context)
    F->>F: Constant-time secret check, 1 MB cap, Pydantic validation
    F->>F: Resolve AgentRegistry, build untrusted data envelope
    F->>M: Normalized generation request (timeout bounded, no retries)
    M-->>F: Generated text + metadata
    F->>F: Validate AgentResponse (non-empty, max 12000 chars)
    F-->>N: Structured response (content, provider, model)
    N->>N: Validate internalAiResponseSchema
    N->>P: RPC append_ai_turn (Service Role, atomic lock + sequence)
    P-->>N: Saved conversationId + assistant message
    N-->>W: 200 OK JSON + X-Request-Id
    W-->>S: Display grounded explanation
```

### Diagram 3: Intelligence Engine Internal Architecture (Full Details in [Intelligence Engine Components](./intelligence-engine-components.md))

```mermaid
flowchart LR
    subgraph Ingress ["FastAPI Ingress Boundary"]
        PLM["PayloadLimitMiddleware (Implemented)"]
        CID["Correlation & Headers Middleware (Implemented)"]
        API["API Layer (/health, /v1/agents/respond) (Implemented)"]
        Auth["Internal Auth (compare_digest) (Implemented)"]
        Schemas["Strict Pydantic Schemas (Implemented)"]
    end

    subgraph Orchestration ["Orchestration & Prompting"]
        Orch["AgentService / Orchestrator (Partial)"]
        Reg["Agent Registry (edututor, mentor) (Implemented)"]
        Prompt["Prompt Management (Proposed Module)"]
        Ctx["Context Management & Envelope Builder (Partial)"]
        Guard["Safety & Guardrails (Proposed Module)"]
    end

    subgraph Knowledge ["Knowledge & Memory (Placeholder / Proposed)"]
        RAG["RAG Pipeline (Placeholder)"]
        Ret["Vector Retrieval Client (Proposed)"]
        Mem["Memory Management (Placeholder)"]
        DocProc["Document Processing (Placeholder)"]
        Embed["Embedding Service (Proposed)"]
    end

    subgraph Providers ["Model Provider Layer"]
        Factory["Provider Factory (Implemented)"]
        Proto["ModelProvider Protocol (Implemented)"]
        GeminiA["Gemini Adapter (Proposed)"]
        OpenAIA["OpenAI Adapter (Implemented)"]
    end

    subgraph Quality ["Validation & Cross-Cutting"]
        OutVal["Output Validation (Partial)"]
        Err["Error Handling & Sanitization (Implemented)"]
        Obs["JSON Logging & Observability (Partial)"]
        Eval["Evaluation Framework (Placeholder)"]
        Jobs["Background Job Integration (Proposed)"]
    end

    PLM --> CID --> API --> Auth --> Schemas --> Orch
    Orch --> Reg
    Orch --> Prompt
    Orch --> Ctx
    Ctx -.-> RAG
    RAG -.-> Ret
    Ctx -.-> Mem
    Orch --> Guard
    Orch --> Factory --> Proto
    Proto -.-> GeminiA
    Proto --> OpenAIA
    Factory --> OutVal
    OutVal --> Err
    Orch -.-> Obs
    Eval -.-> Orch
    Jobs -.-> DocProc --> Embed
```

### Diagram 4: Document Ingestion and RAG Pipeline (Proposed Architecture)

```mermaid
flowchart TB
    subgraph UploadFlow ["Phase 1: Authorized Document Ingestion (Proposed)"]
        U1["1. Student Uploads PDF / TXT / CSV via Next.js Gateway"]
        U2["2. NestJS Validates Auth, Quota, Extension, MIME, Magic Bytes"]
        U3["3. Malware Scan & Size/Page Checks (10 MB max)"]
        U4["4. Store Private Object in Supabase Storage (student_id/doc_id)"]
        U5["5. Create student_documents Row (status: pending) + Enqueue Job"]
        U6["6. Worker Fetches File, Extracts Text Safely (No Code Execution)"]
        U7["7. Clean Text & Semantic Chunking (Overlap + Page/Section Metadata)"]
        U8["8. Embedding Service Generates Vectors (Configured Provider)"]
        U9["9. Store Chunks + Embeddings in pgvector (With student_id & doc_id)"]
        U10["10. Mark Document Ready (status: ready) or Failed (Honest Error)"]
        U1 --> U2 --> U3 --> U4 --> U5 --> U6 --> U7 --> U8 --> U9 --> U10
    end

    subgraph QueryFlow ["Phase 2: Retrieval-Augmented Generation (Proposed)"]
        Q1["1. Student Asks EduTutor About Lecture Note"]
        Q2["2. NestJS Verifies JWT, Ownership & Enforces student_id Filter"]
        Q3["3. Query Embedding / Hybrid Lexical + Vector Retrieval (Top-K)"]
        Q4["4. RLS + Metadata Filter Excludes Other Students & Unready Docs"]
        Q5["5. NestJS Sends Bounded Chunks as Untrusted Reference Data"]
        Q6["6. FastAPI Serializes Chunks in Reference Envelope (Never System Role)"]
        Q7["7. Gemini Generates Grounded Explanation + Source References"]
        Q8["8. Output Validator Checks Length, Format & Citation IDs"]
        Q9["9. NestJS Persists Turn + Citations via append_ai_turn"]
        Q1 --> Q2 --> Q3 --> Q4 --> Q5 --> Q6 --> Q7 --> Q8 --> Q9
    end

    U9 -.->|"Vector Index Read (RLS Filtered)"| Q3
```

---

## 6. Cross-Cutting Engineering Qualities

### 6.1 Scalability

- **Stateless Services:** Next.js, NestJS, and FastAPI hold no durable user state in memory; any instance can serve any request once rate limits and auth-flow cooldowns move to Redis.
- **Database Efficiency:** Indexed ownership queries (`ai_conversations_owner_agent_idx`), exact server-side RPC counts (`student_dashboard_counts`), and bounded pagination (`limit=100` threads, `limit=200` messages) protect PostgreSQL. Future catalogues and chunk lists must add cursor pagination.
- **Async Offloading:** Heavy PDF parsing, OCR (if added), and batch embeddings belong strictly in background workers so chat latency stays predictable.

### 6.2 Reliability and Error Handling

- **No Fabricated Responses:** Disabled or failing providers produce explicit structured errors (`503 PROVIDER_NOT_CONFIGURED`, `502 PROVIDER_UNAVAILABLE`, `504 UPSTREAM_TIMEOUT`) and never write fake assistant rows.
- **No Automatic Duplicate Cost Retries:** `OpenAIProvider` enforces `max_retries=0`. Proposed `GeminiProvider` must follow the same rule for generation calls; idempotent embedding/ingestion jobs may use bounded exponential backoff inside the worker queue.
- **Atomic Persistence:** `append_ai_turn` locks the conversation row (`FOR UPDATE`) and appends the user + assistant pair with sequential ordering in a single PostgreSQL transaction.

### 6.3 Observability and Cost Control

- **Correlation IDs:** `X-Request-Id` UUIDs flow from Next.js → NestJS → FastAPI and return in headers and JSON error envelopes.
- **Privacy-Safe Logs:** Operational logs record `request_id`, `method`, `status`, `duration_ms`, and `event` only — never prompts, document text, academic records, tokens, or secrets.
- **Cost Tracking (Proposed):** Extend `AgentResponse` and `ai_messages` (via a future approved migration) to record `input_tokens`, `output_tokens`, `latency_ms`, and `estimated_cost_usd` per model turn so pilot budgets are measurable without logging prompt content.

### 6.4 Deployment Architecture

- Each service builds independently via its Dockerfile in `infrastructure/docker/` (`web.Dockerfile`, `backend.Dockerfile`, `ai-engine.Dockerfile`).
- In production, **Next.js** and **NestJS** terminate HTTPS behind a reverse proxy/ingress; **FastAPI** runs on a private network with **no public port** and outbound HTTPS access solely to configured AI provider APIs.
- All runtime secrets (`SUPABASE_SERVICE_ROLE_KEY`, `AUTH_FLOW_SECRET`, `AI_ENGINE_SHARED_SECRET`, `GEMINI_API_KEY`, `OPENAI_API_KEY`) live in the deployment secret manager, never in Git or `NEXT_PUBLIC_*` variables.
- See [Deployment Guide](../deployment/deployment-guide.md) and [Environment Configuration](../deployment/environment-configuration.md) for deployment checklists.

### 6.5 Future Extensibility (11-Module Ecosystem)

The architecture cleanly accommodates planned modules from [Product Roadmap](../product/product-roadmap.md) without modifying core boundaries:

- **ResearchMate:** Extends Agent Registry + adds vetted external academic search tools via explicit tool allowlists.
- **DataLab:** Uses isolated CSV/Excel analysis inside a dedicated worker/sandbox (never in-process inside NestJS/FastAPI).
- **EduWorkspace (Coding Studio):** Executes student code exclusively in an external sandbox with strict CPU, memory, time, and network isolation.
- **CareerPilot / OpportunityHub:** Adds verified official-source opportunity ingestion with explicit source URLs and deadline validation.
- **Institutional Dashboard:** Reads approved aggregate/cohort views only; zero implicit access to private student AI consultations.

---

## 7. Identified Architectural Gaps & Implementation Priorities

| Priority | Gap / Discrepancy                                | Evidence                                                                                                                         | Recommended Controlled Remediation                                                                                                                                                             |
| :------: | :----------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  **P0**  | No Gemini provider adapter yet                   | `app/core/config.py` restricts `model_provider` to `disabled \| openai`.                                                         | Implement `GeminiProvider` conforming to `ModelProvider`, add `google-genai` dependency, env vars, mocked unit tests, and privacy/data-retention review before pilot rollout.                  |
|  **P0**  | Live DB/RLS & container verification pending     | Documented in [foundation verification](../testing/foundation-verification.md) due to image download limits in init environment. | Run `supabase test db` (`rls.test.sql` + `registration.test.sql`) and Docker image builds in CI/staging.                                                                                       |
|  **P1**  | Token & latency telemetry absent                 | `AgentResponse` returns `{content, provider, model}` only; `ai_messages` has no token columns.                                   | Add optional structured `usage` field to internal contract first, then approved migration for aggregate usage/quota tracking.                                                                  |
|  **P1**  | Internal HTTP error mapping collapses 4xx/5xx    | `AiEngineClient` maps all non-503 failures from FastAPI to `502`.                                                                | Distinguish `401`/`403` (misconfigured secret), `413`/`422` (contract bug), and `502`/`504` (provider failure/timeout) for cleaner operational alerts while keeping client messages sanitized. |
|  **P1**  | Shared rate limiting & reset locks missing       | Process-local `StudentThrottlerGuard` and Next.js auth limits.                                                                   | Introduce Redis-backed throttler store before deploying multiple NestJS or Next.js replicas.                                                                                                   |
|  **P2**  | RAG & document ingestion unimplemented           | Empty `app/rag/`, `app/document_processing/`, closed Storage `INSERT` policy, no `pgvector` migration.                           | Ship ingestion pipeline + scanning + `student_documents`/`document_chunks` migration + RLS tests before enabling uploads.                                                                      |
|  **P2**  | Request/history payload sizing & token budgeting | 40 KB browser cap vs. 1 MB FastAPI cap; message-count slicing (`slice(-20)`) with no token counter.                              | Add explicit token budgeter inside `Context Management` before passing RAG chunks into prompts.                                                                                                |
|  **P2**  | Internal transport encryption                    | Local `compose.yaml` uses plain HTTP inside Docker bridge.                                                                       | Require private network TLS/mTLS and documented rotation for `AI_ENGINE_SHARED_SECRET` in production.                                                                                          |
|  **P3**  | Persistent memory & evaluation suite             | Empty `app/memory/` and `app/evaluation/`.                                                                                       | Define student consent, view/edit/delete UX, and evaluation dataset (synthetic/consented) before enabling persistent memory or claiming accuracy metrics.                                      |

---

## 8. Architecture Decision Summary

| Decision                | Choice                                                      | Rationale                                                                                                                     |
| :---------------------- | :---------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| Service topology        | 3 independent apps (Next.js, NestJS, FastAPI) in 1 monorepo | Clear deployment/security boundaries without premature microservice sprawl.                                                   |
| Authorization owner     | NestJS + Supabase RLS (single boundary)                     | Prevents duplicated auth logic and keeps database credentials out of AI code.                                                 |
| Primary AI provider     | Gemini behind `ModelProvider` Protocol (OpenAI retained)    | Cost-effective long-context education model with zero SDK lock-in in agents.                                                  |
| Internal AI auth        | Constant-time shared bearer secret + private network TLS    | Simple, zero-dependency, verifiable boundary suitable for private service-to-service traffic (upgradable to mTLS/OIDC later). |
| Vector storage          | `pgvector` inside Supabase PostgreSQL (proposed)            | Reuses existing RLS, cascades deletes cleanly, and minimizes infrastructure.                                                  |
| Async processing        | Deferred Redis + Celery/worker (interfaces reserved)        | Avoids idle infrastructure until document ingestion/notifications require retries.                                            |
| Untrusted data handling | Strict JSON user-message envelope + schema validation       | Ensures student context, history, and future retrieved chunks never enter system instructions.                                |
| Failure semantics       | Honest explicit errors (`502`/`503`/`504`), zero fake text  | Protects academic trust and prevents poisoned conversation history.                                                           |
