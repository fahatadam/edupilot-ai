# Service Responsibilities and Boundaries

> **Status:** Architectural Specification (Design Only)
> **Last Updated:** December 2026
> **Parent Blueprint:** [Intelligence System Architecture](./intelligence-system-architecture.md)
> **Related Documents:**
> [AI Request Lifecycle](./ai-request-lifecycle.md) ·
> [Security and Trust Boundaries](./security-and-trust-boundaries.md) ·
> [API Documentation](./api-documentation.md) ·
> [Database Design](./database-design.md)

This document defines the exact responsibilities, permitted interactions, prohibited actions, and data ownership boundaries for each major tier in **EduPilot AI**.

---

## 1. Boundary Overview Matrix

| Capability                                       | Next.js Frontend & Gateway |        NestJS Backend API        |   FastAPI Intelligence Engine   |   Supabase Platform   |
| :----------------------------------------------- | :------------------------: | :------------------------------: | :-----------------------------: | :-------------------: |
| UI rendering & interaction state                 |         **Owner**          |                —                 |                —                |           —           |
| HttpOnly session cookies & CSRF origin check     |         **Owner**          |                —                 |                —                |           —           |
| Password auth, email verification, OTP/PKCE      |        Server proxy        |      Verifies token + email      |                —                |       **Owner**       |
| JWT cryptographic verification (`RS256`/`ES256`) | Pre-check via `getUser()`  |        **Authoritative**         |                —                |      Issues JWKS      |
| Student authorization & ownership checks         |             —              |            **Owner**             |                —                |  **Enforces (RLS)**   |
| Profile, onboarding, academy, portfolio CRUD     |     Allowlisted proxy      |            **Owner**             |                —                |      Stores data      |
| AI conversation ownership & history retrieval    |     Allowlisted proxy      |            **Owner**             |     Receives bounded slice      |      Stores data      |
| Internal request auth (NestJS → FastAPI)         |             —              |       Sends bearer secret        | **Verifies (`compare_digest`)** |           —           |
| Agent registry & prompt engineering              |             —              |         Passes agent ID          |            **Owner**            |           —           |
| Context serialization (untrusted data envelope)  |             —              |      Supplies bounded data       |            **Owner**            |           —           |
| LLM provider abstraction (Gemini / OpenAI)       |             —              |                —                 |            **Owner**            |           —           |
| RAG retrieval execution (Proposed)               |             —              | **Enforces ownership & fetches** |    Formats & grounds prompt     |   `pgvector` index    |
| Document upload validation & signing (Proposed)  |       Streams upload       |            **Owner**             |                —                |    Private Storage    |
| Document parsing, chunking, embedding (Proposed) |             —              |          Dispatches job          |      Shared logic / worker      |     Stores chunks     |
| Atomic AI turn persistence (`append_ai_turn`)    |             —              |     Calls RPC (service role)     |                —                |    **Owner (RPC)**    |
| Rate limiting & quota tracking                   |  Per-email auth cooldowns  |  **Per-student API/AI limits**   |        Request size cap         |           —           |
| Student code execution (Future EduWorkspace)     |             —              |                —                 |                —                | Isolated sandbox only |

---

## 2. Next.js Frontend and Session Gateway (`apps/web`)

**Current Status:** Implemented (defaults to `NEXT_PUBLIC_APP_MODE=preview`; set `connected` to activate live boundaries).

### Responsibilities

1. **Student-Facing Interfaces:** Landing page, authentication screens, student dashboard, EduTutor, EduPilot Mentor, Learning Academy, Portfolio, Profile, and Settings.
2. **Same-Origin Session Gateway (`/api/backend/[...path]`):**
   - Validates `Origin` on mutating HTTP methods (`POST`, `PATCH`, `DELETE`).
   - Enforces a strict regex allowlist of `/v1/*` paths (`students/me`, `catalogue`, `academy/courses`, `portfolio`, `ai/messages`, `ai/conversations`).
   - Enforces a 40,000-byte JSON body ceiling with UTF-8 byte counting (`lib/request-body.ts`).
   - Verifies the user session and confirmed email via `serverAuth()` before forwarding requests.
   - Injects `Authorization: Bearer <access_token>` and `X-Request-Id` server-side so raw JWTs never sit in browser JavaScript state or `localStorage`.
3. **Authentication Gateway (`/api/auth/[action]`):** Handles register, login, logout, forgot-password, reset-password, resend-verification, and temporary flow cleanup using server-side Supabase Auth and AES-256-GCM encrypted `AUTH_FLOW_SECRET` cookies.
4. **Authorized File Upload Entry (Proposed):** Will forward bounded multipart uploads to NestJS through an explicit allowlisted endpoint once server-side scanning and extraction exist. Currently disabled.
5. **Client State Hygiene:** Uses session-keyed TanStack Query caches (cleared on logout) and explicit error displays with `requestId` support. Displays authored preview examples honestly when running in `preview` mode.

### Strict Prohibitions

- Must **never** call FastAPI directly.
- Must **never** hold or expose `AI_ENGINE_SHARED_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, or `AUTH_FLOW_SECRET` in `NEXT_PUBLIC_*` variables or client bundles.
- Must **never** infer permissions, email verification, or password-recovery rights from URL parameters or client state.
- Must **never** fabricate AI replies or citations when services are unavailable.

---

## 3. NestJS Backend API (`apps/backend`)

**Current Status:** Implemented (core MVP modules, auth verification, throttling, AI client). Queue/upload orchestration is placeholder/proposed.

NestJS is the **main application backend and authoritative security boundary**.

### Responsibilities

1. **Authentication & Authorization (`modules/auth`):**
   - Global default-deny `AuthGuard` (routes require auth unless decorated with `@Public()`).
   - Verifies `RS256`/`ES256` JWT signatures against Supabase JWKS, checking `issuer`, `audience` (`authenticated`), `exp`, UUID `sub`, and trusted `app_metadata.role === 'student'`.
   - Independently confirms active email verification via Supabase `/auth/v1/user` (fails closed on Auth outage).
2. **Student Data & Business Logic (`modules/students`, `catalogue`, `academy`, `portfolio`):**
   - Owns profile updates, onboarding completion, university/programme catalogue reads, idempotent course enrolment, and portfolio CRUD with explicit `private`/`public` visibility.
3. **Conversation Ownership & Context Assembly (`modules/ai`):**
   - Queries `ai_conversations` and `ai_messages` under the student's JWT (RLS).
   - Verifies `conversationId` belongs to the authenticated student and matches the requested `agent` (`edututor` or `mentor`).
   - Fetches bounded history (last 20 turns) and minimal student context (`study_level`, `career_goal`).
   - _(Proposed)_ Will enforce ownership filters and retrieve authorized document chunks from `pgvector` before sending them to FastAPI.
4. **Authorized Document & Storage Management (Proposed):**
   - Validates extension, MIME type, magic-byte signatures, file size (10 MB max), and malware scan status.
   - Issues short-lived signed read URLs scoped to `${student_id}/...` paths.
   - Persists `student_documents` metadata and enqueues background ingestion jobs via `JobDispatcher`.
5. **Internal AI Engine Client (`integrations/ai-engine`):**
   - Validates outbound payloads with `internalAiRequestSchema` (Zod).
   - Authenticates to FastAPI using `Authorization: Bearer ${AI_ENGINE_SHARED_SECRET}` over private networking/TLS.
   - Enforces bounded timeouts (`AI_TIMEOUT_MS`, default 55,000 ms).
   - Validates inbound FastAPI responses with `internalAiResponseSchema` before returning or persisting.
6. **Trusted Persistence (`database/database.service.ts`):**
   - Uses `forStudent(student)` (student JWT + anon key) for all ordinary PostgREST queries so RLS always applies.
   - Restricts `forAiWrites()` (`SUPABASE_SERVICE_ROLE_KEY`) exclusively to calling the `append_ai_turn` RPC after ownership verification and successful model generation.
7. **Quotas, Rate Limiting & Errors:**
   - `StudentThrottlerGuard` tracks per verified student ID (60 req/min global, 10 req/min on `POST /v1/ai/messages`).
   - `ApiExceptionFilter` sanitizes exceptions into `{ error: { code, message, requestId } }`.
8. **Background Job Coordination (Placeholder → Proposed):**
   - Reserved seam in `src/queues/contracts.ts` (`JobDispatcher`) and `src/events/contracts.ts` (`StudentProfileCompleted`) for dispatching asynchronous ingestion and notification work.

### Why Authorization & Database Access Must Remain in NestJS

- **Prevents Split-Brain Security:** Duplicating JWT/JWKS validation, email verification checks, and RLS rules across TypeScript and Python creates drift and subtle authorization bypass bugs.
- **Shrinks the AI Blast Radius:** FastAPI executes untrusted text framing, external LLM SDKs, and future file parsers. Holding zero database credentials guarantees a compromised AI library or parser cannot read or overwrite other students' records.
- **Centralizes Auditability & Quotas:** All state mutations, usage accounting, and rate limits execute in one service.

### Strict Prohibitions

- Must **never** pass raw `SUPABASE_SERVICE_ROLE_KEY` or user JWTs into FastAPI or LLM prompts.
- Must **never** persist failed or invalid AI responses as successful assistant messages.
- Must **never** accept client-supplied `studentId` values (always derived from verified JWT `sub`).

---

## 4. Python / FastAPI Intelligence Engine (`apps/ai-engine`)

**Current Status:** Core orchestration, auth, schemas, `edututor`/`mentor` definitions, and optional `OpenAIProvider` are **implemented**. `rag/`, `document_processing/`, `memory/`, `evaluation/`, and `agents/future/` are **placeholders**. `GeminiProvider` is **proposed**.

FastAPI is the **dedicated AI intelligence and orchestration service**, NOT a second application backend.

### Responsibilities

1. **Internal Request Boundary (`core/auth.py`, `core/payload_limit.py`, `main.py`):**
   - Accepts requests only from callers presenting the matching `AI_ENGINE_SHARED_SECRET` (verified via constant-time `secrets.compare_digest`).
   - Enforces a 1,000,000-byte streamed body ceiling to accommodate bounded history (and future bounded RAG chunks).
   - Propagates `X-Request-Id`, sets `X-Content-Type-Options: nosniff`, and disables OpenAPI `/docs` in production.
2. **Schema Validation (`schemas/agents.py`):**
   - Enforces `StrictModel` (`extra="forbid"`, `str_strip_whitespace=True`).
   - Rejects unknown agents, system-role history messages, malformed UUIDs, and oversized fields.
3. **Agent Registry & Orchestration (`agents/`, `services/agent_service.py`):**
   - Maps verified agent identifiers (`edututor`, `mentor`, and future approved agents) to immutable system instruction definitions.
   - Coordinates prompt assembly, safety reminders, context packaging, future RAG/memory formatting, and provider invocation.
4. **Provider Abstraction & Adapters (`llm/`):**
   - Exposes `ModelProvider` Protocol independent of vendor SDKs.
   - Intended primary provider: **Gemini** (`GeminiProvider` — proposed).
   - Existing optional adapter: **OpenAI** (`OpenAIProvider` — implemented, `store=False`, `max_retries=0`, `max_output_tokens=2000`).
5. **Context Framing & Injection Hygiene:**
   - Places all student context, conversation history, and future retrieved chunks inside a JSON user-message data envelope—never interpolated into system instructions.
   - Omits `studentId` from prompts sent to external providers.
6. **Output Validation & Error Sanitization:**
   - Validates provider output against `AgentResponse` (non-empty, max 12,000 characters, provider/model metadata present).
   - Maps configuration or upstream failures to `ProviderNotConfigured` (503) and `ProviderUnavailable` (502) without leaking SDK tracebacks or prompts.
7. **Observability & Evaluation (Partial / Placeholder):**
   - Emits JSON operational logs containing `timestamp`, `level`, `event`, `request_id`, `method`, `status`, and `duration_ms` only.
   - Hosts future offline/CI evaluation suites (`app/evaluation/`) for accuracy, grounding, injection resistance, and mentor usefulness.

### Application Logic vs. Intelligence Logic

| Application Business Logic (NestJS)                           | AI Intelligence Logic (FastAPI)                                                          |
| :------------------------------------------------------------ | :--------------------------------------------------------------------------------------- |
| "Is this user verified and allowed to access conversation X?" | "Which agent definition and instruction template serve `edututor`?"                      |
| "Has this student exceeded their 10 req/min AI quota?"        | "How should untrusted context, history, and retrieved chunks be framed?"                 |
| "Which rows from PostgreSQL belong to student A?"             | "Which LLM adapter (Gemini vs. OpenAI) executes this call and how are timeouts handled?" |
| "Persist user prompt + assistant reply atomically."           | "Is the model output well-formed, bounded, non-empty, and free of invalid citations?"    |

### Strict Prohibitions

- Must **never** connect directly to Supabase PostgreSQL or hold `SUPABASE_SERVICE_ROLE_KEY`.
- Must **never** serve public browser traffic.
- Must **never** store long-term student data in local disk/memory across requests.
- Must **never** fabricate model output when a provider is disabled or failing.
- Must **never** execute student-uploaded code.

---

## 5. Supabase Platform (`supabase/`)

### 5.1 Supabase Auth

- **Owns:** User identities (`auth.users`), password hashing, email confirmations, password policies (`min 8`, upper/lower/digits/symbols), OTP/PKCE recovery tokens, and asymmetric signing keys (`RS256`/`ES256`).
- **Role Authority:** Trusted roles live strictly in `app_metadata.role` (never user-editable `raw_user_meta_data`).
- **Boundary:** Accessed server-side by Next.js (session flows) and NestJS (JWKS verification + `/auth/v1/user` email-confirmed verification).

### 5.2 PostgreSQL

- **Owns:** All relational tables (`profiles`, `student_profiles`, `student_registration_profiles`, `student_development_goals`, `student_consents`, `student_interests`, `student_skills`, `universities`, `departments`, `academic_programmes`, `learning_courses`, `course_modules`, `course_lessons`, `course_enrollments`, `student_projects`, `portfolio_items`, `ai_conversations`, `ai_messages`) and server-side RPCs (`save_student_profile`, `enroll_course`, `student_dashboard_counts`, `append_ai_turn`).
- **RLS Guarantee:** Every MVP and registration table enables Row Level Security and revokes default `anon`/`authenticated` access before granting narrow owner-scoped policies.
- **AI Tables Read-Only to Students:** Students have `SELECT` only on `ai_conversations` and `ai_messages`. Inserts happen solely through the `service_role`-restricted `append_ai_turn` function.

### 5.3 Supabase Storage

- **Current Bucket:** `student-materials` (private, `public = false`, 10 MB limit, allowed MIME types: `application/pdf`, `text/plain`, `text/csv`).
- **Current Access Policy:** Owner-folder `SELECT` only (`(storage.foldername(name))[1] = auth.uid()::text`). `INSERT` / upload policies remain **deliberately closed** until NestJS implements signature validation, malware scanning, and bounded extraction.
- **Data Ownership:** Every object path must be prefixed with `{student_id}/{document_id}/...`. No cross-student sharing unless explicitly designed with audited authorization.

### 5.4 pgvector (Proposed)

- **Status:** Not yet enabled in migrations.
- **Planned Responsibility:** Store normalized vector embeddings in a `document_chunks` table tied via foreign key (`ON DELETE CASCADE`) to `student_documents` and `profiles(id)` (`student_id`).
- **Mandatory Guardrail:** Vector similarity RPCs must execute with mandatory `student_id` equality filters and RLS enabled. No global cross-student vector index query may run for private student notes.

---

## 6. Data Ownership Summary

| Data Asset                           | System of Record                   | Read Path                         | Write Path                                      | Visibility Default                |
| :----------------------------------- | :--------------------------------- | :-------------------------------- | :---------------------------------------------- | :-------------------------------- |
| User credentials & email status      | Supabase Auth                      | NestJS / Next.js server           | Supabase Auth                                   | Private                           |
| Academic & registration profiles     | PostgreSQL                         | NestJS (RLS)                      | NestJS RPC / Auth trigger                       | Private                           |
| Consent records (`student_consents`) | PostgreSQL                         | NestJS (RLS)                      | Auth trigger (marketing flag editable by owner) | Private                           |
| Portfolio items                      | PostgreSQL                         | NestJS (RLS) / `anon` if `public` | NestJS (RLS)                                    | `private` (opt-in `public`)       |
| AI conversations & messages          | PostgreSQL                         | NestJS (RLS)                      | `append_ai_turn` RPC (`service_role` only)      | Private (no institutional access) |
| Uploaded lecture notes               | Supabase Storage                   | Short-lived signed URL (proposed) | Authorized NestJS upload (proposed; closed)     | Private                           |
| Document chunks & embeddings         | PostgreSQL + `pgvector` (proposed) | NestJS filtered RPC (proposed)    | Isolated ingestion worker (proposed)            | Private                           |
| Persistent student memory            | PostgreSQL (proposed)              | NestJS (RLS, student-controlled)  | NestJS after explicit consent/policy            | Private                           |
| LLM API keys & shared secrets        | Deployment Secret Manager          | Service runtime env only          | Ops / Secret Manager rotation                   | Strictly confidential             |
