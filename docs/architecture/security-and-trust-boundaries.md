# Security Architecture and Trust Boundaries

> **Status:** Security Blueprint (Reflects Current Controls + Required Controls for Proposed Features)
> **Last Updated:** December 2026
> **Parent Blueprint:** [Intelligence System Architecture](./intelligence-system-architecture.md)
> **Related Documents:**
> [Service Responsibilities](./service-responsibilities.md) ·
> [AI Request Lifecycle](./ai-request-lifecycle.md) ·
> [Security Guidelines](../security/security-guidelines.md) ·
> [Database Design](./database-design.md)

---

## 1. Trust Boundary Diagram

```mermaid
flowchart TB
    subgraph TB0 ["Trust Boundary 0: Untrusted Zone (Internet & User Input)"]
        User["Student Browser / JS Runtime"]
        Files["Uploaded Documents (Untrusted Content)"]
        LLMOut["External Model Outputs (Untrusted Until Validated)"]
    end

    subgraph TB1 ["Trust Boundary 1: Public Edge (HTTPS + Same-Origin)"]
        Next["Next.js Session Gateway (HttpOnly Cookies + AUTH_FLOW_SECRET)"]
    end

    subgraph TB2 ["Trust Boundary 2: Application Security Boundary"]
        Nest["NestJS Backend API (JWKS + Email Check + RLS Client + Quotas)"]
    end

    subgraph TB3 ["Trust Boundary 3: Private Internal Network (No Public Ingress)"]
        FastAPI["FastAPI Intelligence Engine (Shared Secret + No DB Creds)"]
        Worker["Isolated Ingestion Worker (Proposed: No Code Execution)"]
    end

    subgraph TB4 ["Trust Boundary 4: Authoritative Data & Identity Stores"]
        Auth["Supabase Auth (RS256/ES256 Signing Keys)"]
        PG["Supabase PostgreSQL + RLS (+ Proposed pgvector)"]
        Storage["Supabase Storage (Private student-materials Bucket)"]
    end

    subgraph TB5 ["Trust Boundary 5: External AI Vendors"]
        Providers["Gemini API (Proposed) / OpenAI API (Optional)"]
    end

    User -->|"Crosses TB0->TB1: Origin Check + Cookie + 40 KB Cap"| Next
    Files -.->|"Crosses TB0->TB2: Signature + Scan + Size Limit (Proposed)"| Nest
    Next -->|"Crosses TB1->TB2: Server Bearer JWT + Allowlist"| Nest
    Nest -->|"Crosses TB2->TB4: JWKS + Student JWT (RLS) / Scoped RPC"| Auth
    Nest -->|"Student JWT (RLS) or append_ai_turn (Service Role)"| PG
    Nest -.->|"Signed Private URL (Proposed)"| Storage
    Nest -->|"Crosses TB2->TB3: Shared Secret + Private TLS"| FastAPI
    FastAPI -->|"Crosses TB3->TB5: Outbound HTTPS + Vendor Key (No studentId)"| Providers
    Providers -->|"Returns Untrusted Output"| LLMOut
    LLMOut -->|"Validated in FastAPI AND NestJS"| FastAPI
    Worker -.->|"Scoped Fetch + Clean Extraction"| Storage
    Worker -.->|"Filtered Chunk Insert"| PG
```

---

## 2. Authentication and Authorization Controls

| Boundary                     | Mechanism                                                                               |                 Status                 | Enforcement Details                                                                                                                                                                                                                                                                      |
| :--------------------------- | :-------------------------------------------------------------------------------------- | :------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Browser → Next.js**        | HttpOnly cookies (`SameSite=Lax`, `Secure` in prod) + `sameOrigin()` check on mutations |            **Implemented**             | Raw JWTs never stored in `localStorage` or React state; `AUTH_FLOW_SECRET` encrypts temporary verification/recovery cookies via AES-256-GCM; `rememberMe` controls session vs. 30-day cookie lifetime.                                                                                   |
| **Next.js → NestJS**         | Server-side `Authorization: Bearer <access_token>` over `API_INTERNAL_URL`              |            **Implemented**             | Allowlisted `/v1/*` paths only; confirmed email verified before forwarding; `X-Request-Id` forwarded; `Cache-Control: no-store`.                                                                                                                                                         |
| **NestJS AuthZ**             | Global default-deny `AuthGuard` + `TokenVerifier`                                       |            **Implemented**             | Verifies `RS256`/`ES256` signatures via Supabase JWKS (`HS256` deliberately rejected), validates `issuer`, `audience=authenticated`, `exp`, UUID `sub`, trusted `app_metadata.role === 'student'`, and confirms active `email_confirmed_at` via `/auth/v1/user`. Fails closed on outage. |
| **NestJS → FastAPI**         | Internal Bearer credential (`AI_ENGINE_SHARED_SECRET`, ≥32 chars)                       | **Implemented** (TLS required in prod) | Compared using constant-time `secrets.compare_digest` in FastAPI (`app/core/tokens.py`). In production, run over private VPC/network with TLS (or mTLS) and rotate secrets regularly.                                                                                                    |
| **Service-to-Service AuthZ** | Explicit scoped payloads                                                                |            **Implemented**             | FastAPI has **zero** Supabase credentials and accepts only bounded context already authorized by NestJS for a single request.                                                                                                                                                            |

---

## 3. Data Isolation, RLS, and Credential Hygiene

### 3.1 Secret Management

- **Strict Separation:**
  - `NEXT_PUBLIC_*`: Public non-secret config only (`NEXT_PUBLIC_APP_MODE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`).
  - Web server-only: `AUTH_FLOW_SECRET` (≥32 random chars, placeholder rejected).
  - Backend server-only: `SUPABASE_SERVICE_ROLE_KEY`, `AI_ENGINE_SHARED_SECRET`.
  - AI engine server-only: `AI_ENGINE_SHARED_SECRET` (whitespace and example placeholder rejected in `core/config.py`), `GEMINI_API_KEY` (proposed), `OPENAI_API_KEY` (optional; whitespace/placeholder rejected in `OpenAIProvider`).
- **Never Committed:** `.env` and `.env.local` files stay untracked; examples use explicit placeholders. Use secret managers + secret scanning in CI/CD.

### 3.2 Supabase RLS & Student Data Isolation

- Every table across all 5 migrations enables RLS and revokes default `anon`/`authenticated` grants.
- Owner predicates (`student_id = auth.uid()`) are enforced at **two independent layers**: explicit query filters in NestJS **and** PostgreSQL RLS policies.
- Institutional/admin roles receive **no** implicit access to private student AI consultations (`ai_conversations` / `ai_messages`).
- **Service-Role Containment:** `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS globally at the database level; in code it is isolated to `DatabaseService.forAiWrites()`, used solely for `rpc/append_ai_turn` (which itself asserts `auth.role() = 'service_role'` and locks `(id, student_id, agent)` with `FOR UPDATE`).
- **Public Portfolios:** Opt-in per-item visibility (`visibility = 'public'`); private profile and consultation data remain inaccessible anonymously.

### 3.3 Conversation Ownership

- `AiService.owned()` verifies both `id` and `student_id` under the student JWT and matches `agent` (`edututor` \| `mentor`).
- Ownership mismatches return `404 NOT_FOUND` (avoiding record enumeration).
- `ai_conversations` and `ai_messages` are **read-only** to students; clients cannot spoof assistant messages or tamper with message sequences.

### 3.4 File Access Permissions (`student-materials`)

- Private bucket (`public = false`), 10 MB limit, `application/pdf`, `text/plain`, `text/csv`.
- Owner-folder `SELECT` policy exists (`(storage.foldername(name))[1] = auth.uid()::text`).
- Upload (`INSERT`) policies remain **closed** until NestJS enforces full server-side validation, magic-byte inspection, malware scanning, and safe bounded extraction.

---

## 4. Threat Model, Risks, and Mitigations

| Risk / Threat                            | Current Mitigation                                                                                                                                                                                                                                      | Required / Proposed Mitigation                                                                                                                                                                                                                                      |
| :--------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Prompt Injection (Direct & Indirect)** | Immutable system instructions; `student_context`, `student_message`, and history placed inside JSON user-message envelope; `system` role forbidden in `history`; `studentId` omitted from prompts.                                                      | Wrap future RAG chunks and memory records in explicit untrusted reference envelopes; enforce **all** permissions and retrieval filters deterministically in NestJS/PostgreSQL (never rely on prompt wording alone); run injection test suites in `app/evaluation/`. |
| **Cross-Student RAG Leakage**            | RAG not yet enabled.                                                                                                                                                                                                                                    | Mandatory `student_id` + `document_id` filters in PostgreSQL RLS **and** RPC parameters; automated cross-student isolation tests (Student A cannot retrieve Student B's chunks).                                                                                    |
| **Malicious Uploaded Documents**         | Connected uploads disabled; bucket closed to `INSERT`; client-side check in `packages/validators` only hints UX.                                                                                                                                        | Server-side extension + MIME + **magic-byte signature** verification; antivirus/malware scan; PDF page/decompression/memory limits; extract plain text only inside an isolated worker; never execute macros, scripts, or student code.                              |
| **AI Output Injection / Malformed Data** | Dual validation: Pydantic `AgentResponse` (1–12,000 chars) in FastAPI **and** Zod `internalAiResponseSchema` in NestJS.                                                                                                                                 | Safe markdown rendering on frontend (escape raw HTML, block `javascript:` URLs); validate emitted citation IDs against supplied chunk IDs before display.                                                                                                           |
| **Invalid / Oversized Inputs**           | Strict Zod schemas (`extra`/unknown fields rejected), 40 KB cap in Next.js/NestJS, 1 MB streamed cap in FastAPI (`PayloadLimitMiddleware`, preserves valid incoming `X-Request-Id` and sets `nosniff`), UUID validation on routes/headers.              | Add explicit token budgeting when RAG chunks are introduced.                                                                                                                                                                                                        |
| **Abuse / Cost Exhaustion / DoS**        | Per-student `StudentThrottlerGuard` (60/min API, 10/min AI), `max_retries=0` on LLM calls, bounded timeouts (`45s`/`55s`/`65s`), output token cap (`2,000` on OpenAI).                                                                                  | Move rate limiting and auth cooldowns to shared Redis before multi-replica rollout; add daily/monthly per-student token quotas and cost alerts.                                                                                                                     |
| **Sensitive Data in Logs**               | JSON logs emit `request_id`, `method`, `status`, `duration_ms`, `event` only; third-party `httpx`/`httpcore`/`openai` loggers clamped to `WARNING`; Next.js dev request logging disabled; automated privacy test verifies prompts never appear in logs. | Clamp future Gemini SDK loggers similarly in `configure_logging()`; extend future token/cost logs using counts only (never content).                                                                                                                                |
| **External Provider Data Retention**     | `OpenAIProvider` sends `store=False` and omits `studentId`. Note: abuse-monitoring logs may still retain data per vendor policy.                                                                                                                        | Confirm Gemini API billing/tier zero-training and retention settings before enabling pilot student traffic; disclose clearly in approved privacy policy and consent records.                                                                                        |
| **Internal Network Interception**        | Local `compose.yaml` keeps FastAPI off host ports inside bridge network.                                                                                                                                                                                | Enforce private VPC/subnet isolation plus TLS/mTLS between NestJS and FastAPI in production; rotate `AI_ENGINE_SHARED_SECRET`.                                                                                                                                      |
| **Unauthorized Code Execution**          | Strictly forbidden in Next.js, NestJS, and FastAPI.                                                                                                                                                                                                     | Future Coding Studio / DataLab execution must run in an external ephemeral sandbox with strict CPU, memory, disk, time, and egress-network limits.                                                                                                                  |

---

## 5. Key Security Invariants (Non-Negotiable Rules)

1. **Zero Browser-to-FastAPI Traffic:** All student requests pass through Next.js → NestJS.
2. **Zero Direct DB Access from FastAPI:** FastAPI receives only pre-authorized, bounded context from NestJS.
3. **Untrusted Data Never Enters System Instructions:** Student messages, profile fields, conversation history, memory notes, and retrieved document chunks are always treated as untrusted data.
4. **Prompt Engineering Is Not a Security Boundary:** Access control, retrieval isolation, quotas, and tool permissions must be enforced in deterministic code and PostgreSQL RLS.
5. **Fail Closed, Never Fabricate:** Auth outages, missing secrets, disabled providers, or invalid model outputs return explicit sanitized errors — never silent downgrades or fabricated content.
6. **Student Control Over Memory & Visibility:** Persistent memories require explicit consent/control; public portfolio items require explicit per-item opt-in.
