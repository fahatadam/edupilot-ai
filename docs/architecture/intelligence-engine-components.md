# Intelligence Engine Components (`apps/ai-engine`)

> **Status:** Internal Component Design (Distinguishes Implemented vs. Placeholder vs. Proposed)
> **Last Updated:** December 2026
> **Parent Blueprint:** [Intelligence System Architecture](./intelligence-system-architecture.md)
> **Related Documents:**
> [Service Responsibilities](./service-responsibilities.md) ·
> [AI Request Lifecycle](./ai-request-lifecycle.md) ·
> [Security and Trust Boundaries](./security-and-trust-boundaries.md) ·
> [AI Architecture](./ai-architecture.md) ·
> [AI Engine Audit](./ai-engine-audit.md)

This document details all 20 internal components of the Python/FastAPI intelligence engine, why each component exists, its inputs/outputs/dependencies, the **provider-independent AI abstraction** (targeting **Gemini** as primary provider), the **RAG & document-processing architecture**, and the **4-tier memory model**.

---

## 1. Internal Architecture Diagram

```mermaid
flowchart TB
    Caller["NestJS Backend (Private Network + TLS)"]

    subgraph Edge ["1. Ingress, Auth & Contract Layer"]
        C1["PayloadLimitMiddleware (1 MB)"]
        C2["Correlation & Security Headers"]
        C3["API Layer (/health, /v1/agents/respond)"]
        C4["Internal Auth (compare_digest)"]
        C5["Request / Response Schemas (Pydantic)"]
    end

    subgraph Core ["2. Orchestration & Prompting Layer"]
        C6["Agent Orchestrator (AgentService)"]
        C7["Agent Registry (edututor, mentor)"]
        C8["Prompt Management (Proposed)"]
        C9["Context Management & Envelope Builder"]
        C10["Safety & Guardrails (Proposed)"]
    end

    subgraph Knowledge ["3. Knowledge, RAG & Memory (Placeholder / Proposed)"]
        C11["RAG Pipeline Coordinator"]
        C12["Vector Retrieval Interface"]
        C13["Memory Management"]
        C14["Document Processing Pipeline"]
        C15["Embedding Service"]
    end

    subgraph LLM ["4. Provider Abstraction Layer"]
        C16["Provider Factory & Config"]
        C17["ModelProvider Protocol"]
        C18["Gemini Adapter (Proposed Primary)"]
        C19["OpenAI Adapter (Implemented Optional)"]
    end

    subgraph Cross ["5. Validation, Observability & Ops"]
        C20["Output Validation & Citation Check"]
        C21["Error Handling & Sanitization"]
        C22["JSON Logging & Observability"]
        C23["Evaluation Framework (Placeholder)"]
        C24["Background Job Integration (Proposed)"]
    end

    Caller --> C1 --> C2 --> C3 --> C4 --> C5 --> C6
    C6 --> C7
    C6 --> C8
    C6 --> C9
    C9 -.-> C11 -.-> C12
    C9 -.-> C13
    C6 --> C10
    C6 --> C16 --> C17
    C17 -.-> C18
    C17 --> C19
    C16 --> C20
    C20 --> C21
    C6 -.-> C22
    C23 -.-> C6
    C24 -.-> C14 --> C15
    C15 -.-> C17
```

---

## 2. Component Catalog (All 20 Architectural Components)

|  #  | Component                              |                  Status                   | Repo Location                                               | Purpose & Necessity                                                                                                                                                                                | Inputs                                                           | Outputs                                                  | Dependencies / Talks To                                                |
| :-: | :------------------------------------- | :---------------------------------------: | :---------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------- | :------------------------------------------------------- | :--------------------------------------------------------------------- |
|  1  | **API Layer**                          |              **Implemented**              | `app/api/routes.py`, `app/main.py`                          | Exposes minimal HTTP surface (`/health`, `/v1/agents/respond`); separates operational liveness from AI generation.                                                                                 | HTTP requests                                                    | JSON responses / OpenAPI (non-prod only)                 | Internal Auth, Schemas, Orchestrator, Provider Factory                 |
|  2  | **Auth & Internal Request Validation** |              **Implemented**              | `app/core/auth.py`, `tokens.py`, `payload_limit.py`         | Blocks unauthorized callers via constant-time secret check and prevents memory exhaustion from streamed payloads.                                                                                  | `Authorization` header, raw byte stream                          | Allow/reject (`401`/`413`/`503`)                         | `Settings`, `secrets.compare_digest`                                   |
|  3  | **Request & Response Schemas**         |              **Implemented**              | `app/schemas/agents.py`                                     | Enforces `StrictModel` (`extra="forbid"`, trimmed strings, bounded lengths, no `system` history role). Needed to stop contract drift and field injection.                                          | Raw JSON dicts                                                   | Typed `AgentRequest`, `AgentResponse`, `HistoryMessage`  | Pydantic v2                                                            |
|  4  | **Agent Registry**                     |              **Implemented**              | `app/agents/registry.py`, `edututor/`, `mentor/`            | Maps allowlisted agent IDs to immutable frozen definitions. Prevents arbitrary prompt/agent execution.                                                                                             | Agent ID literal (`edututor` \| `mentor`)                        | `AgentDefinition`                                        | Agent instruction modules                                              |
|  5  | **Agent Orchestrator**                 |                **Partial**                | `app/services/agent_service.py`                             | Coordinates the generation pipeline (lookup → prompt framing → provider call → validated return). Needed to keep route handlers thin and testable.                                                 | `AgentRequest`, `ModelProvider`                                  | `AgentResponse`                                          | Agent Registry, Context Mgmt, Provider, (future) RAG/Memory/Guardrails |
|  6  | **Prompt Management**                  |        **Proposed** (inline today)        | `app/agents/*/agent.py` (target: versioned templates)       | Separates static system instructions, version tags, and grounding templates so prompt changes can be evaluated without touching orchestration code.                                                | Agent ID, task mode, prompt version                              | Immutable system instruction string                      | Evaluation Framework                                                   |
|  7  | **LLM Provider Abstraction**           |              **Implemented**              | `app/llm/provider.py`, `factory.py`                         | Decouples agents from vendor SDKs via `ModelProvider` `Protocol`. Enables Gemini adoption, fallback, and mock testing.                                                                             | `instructions`, `message`, `history` (+ proposed params)         | Normalized `AgentResponse`                               | `Settings`                                                             |
|  8  | **Gemini Provider Adapter**            |               **Proposed**                | Target: `app/llm/gemini_provider.py`                        | Intended primary adapter for educational reasoning and grounded explanations via official Google GenAI SDK.                                                                                        | Normalized generation call                                       | `AgentResponse` (`provider="gemini"`)                    | `GEMINI_API_KEY`, `GEMINI_MODEL`, `ModelProvider`                      |
|  9  | **Context Management**                 |                **Partial**                | Inside `agent_service.py` (target: dedicated builder)       | Assembles bounded `student_context`, `history`, and _(proposed)_ `references` inside a strict JSON user-message envelope with future token budgeting.                                              | `StudentContext`, `history[]`, _(proposed)_ chunks/memories      | Serialized user envelope + trimmed history               | Schemas, (future) token estimator                                      |
| 10  | **RAG Pipeline**                       |              **Placeholder**              | `app/rag/__init__.py`                                       | Coordinates query processing, retrieval invocation, chunk ranking, deduplication, and citation-tag formatting. Needed to ground EduTutor in lecture notes.                                         | Student question + authorized chunk list (or retrieval callback) | Ranked, bounded reference envelope + citation map        | Vector Retrieval, Context Mgmt, Output Validation                      |
| 11  | **Document Processing Pipeline**       |              **Placeholder**              | `app/document_processing/__init__.py`                       | Safely extracts, cleans, and chunks PDF/TXT/CSV files inside an isolated worker (not in live HTTP request threads).                                                                                | Validated file stream/bytes + doc metadata                       | Normalized cleaned text chunks + page/section anchors    | Safe parser libs, Embedding Service                                    |
| 12  | **Embedding Service**                  |               **Proposed**                | Target: `app/rag/embeddings.py` (behind Protocol)           | Generates dense vector embeddings behind an abstraction (`EmbeddingProvider`) so embedding models can be upgraded cleanly with dimension tracking.                                                 | Batch of chunk strings or query text                             | Float vectors + `model_id` + `dimensions`                | Configured provider (Gemini embedding model target)                    |
| 13  | **Vector Retrieval**                   |               **Proposed**                | Owned by NestJS/PostgreSQL `pgvector` RPC                   | Executes student-scoped cosine/hybrid similarity search. **Design rule:** NestJS executes the RLS-filtered DB RPC and supplies authorized chunks to FastAPI (preserving zero DB creds in FastAPI). | Query vector, `student_id`, `document_id[]`, `top_k`             | Filtered chunk excerpts + similarity score + metadata    | NestJS / Supabase `pgvector`                                           |
| 14  | **Memory Management**                  |              **Placeholder**              | `app/memory/__init__.py`                                    | Formats approved, student-owned persistent memory items supplied by NestJS and suggests opt-in memory updates without silently persisting sensitive facts.                                         | Approved memory records from NestJS                              | Bounded untrusted memory snippet inside context envelope | Context Mgmt (NestJS owns persistence)                                 |
| 15  | **Response Validation**                |                **Partial**                | `AgentResponse` Pydantic validation                         | Guarantees non-empty, length-bounded output with provider/model metadata; _(proposed)_ verifies cited chunk IDs actually exist in the supplied context.                                            | Raw provider output + supplied reference IDs                     | Validated `AgentResponse` or `ProviderUnavailable`       | Pydantic, RAG Pipeline                                                 |
| 16  | **Safety and Guardrails**              | **Proposed** (prompt policy exists today) | Prompt rules in `agent.py`; future `app/core/guardrails.py` | Adds deterministic input/output checks (e.g., prompt-injection heuristics, academic-integrity guidance, secret/PII leak checks) complementing prompt rules.                                        | Input envelope, draft response                                   | Pass / sanitized warning / reject                        | Orchestrator, Output Validation                                        |
| 17  | **Evaluation Framework**               |              **Placeholder**              | `app/evaluation/__init__.py`                                | Runs repeatable offline benchmarks against synthetic/consented datasets (accuracy, grounding, citation validity, injection resistance, cross-student isolation).                                   | Benchmark suite + provider config                                | Versioned evaluation report                              | Orchestrator, Provider Factory                                         |
| 18  | **Logging and Observability**          |                **Partial**                | `app/core/logging.py`, `main.py`                            | Emits privacy-safe structured JSON (`request_id`, `method`, `status`, `duration_ms`). _(Proposed)_ Add provider latency, token counts, and error codes (never prompts).                            | Request lifecycle events                                         | Stdout JSON log stream                                   | Python `logging`                                                       |
| 19  | **Error Handling**                     |              **Implemented**              | `app/core/errors.py`, `main.py`                             | Converts domain and SDK errors into sanitized `{ error: { code, message, requestId } }` responses. Prevents stack-trace or prompt leakage.                                                         | Exceptions (`HTTPException`, `APIError`, `ValidationError`)      | Consistent JSON error responses                          | API Layer, Providers                                                   |
| 20  | **Background Job Integration**         |               **Proposed**                | Worker entrypoint (separate container from FastAPI HTTP)    | Consumes asynchronous `document-ingestion` jobs from a durable queue (Redis/Celery when needed) so large PDFs never block HTTP requests.                                                           | `StudentJob` (`studentId`, `resourceId`, `requestId`)            | Chunk/embedding completion or failed status event        | Doc Processing, Embedding Service, Storage                             |

> **Note on Existing Adapter:** In addition to the proposed Gemini adapter (#8), `app/llm/openai_provider.py` is **already implemented** as an optional adapter (`MODEL_PROVIDER=openai`).

---

## 3. AI Provider Abstraction Design

The provider abstraction ensures EduPilot AI is **never locked to one vendor SDK**.

### Current Protocol (`app/llm/provider.py`)

```python
class ModelProvider(Protocol):
    async def generate(
        self, *, instructions: str, message: str, history: list[HistoryMessage]
    ) -> AgentResponse: ...
```

### Target Evolution (Minimal, Additive)

1. **Normalized Input/Output:** Extend `AgentResponse` optionally with `usage: TokenUsage | None` (`input_tokens`, `output_tokens`, `total_tokens`) and `latency_ms` so NestJS can track pilot costs across Gemini and OpenAI uniformly.
2. **Gemini Provider Adapter (`GeminiProvider` — Proposed):**
   - Uses the official `google-genai` async SDK inside `app/llm/gemini_provider.py`.
   - Maps `instructions` → system instruction field, `history` (`user`/`assistant`) → normalized Gemini roles (`user`/`model`), and `message` → final `user` turn.
   - Enforces explicit `max_output_tokens`, configured `MODEL_TIMEOUT_SECONDS`, and zero automatic retries (`max_retries=0`) for generation calls.
   - Verifies provider data-retention/logging terms (paid API tier vs. free tier) before processing any real student records.
3. **Configuration Variables:**

| Variable                          |                   Current Status                   | Purpose                                                                   |
| :-------------------------------- | :------------------------------------------------: | :------------------------------------------------------------------------ |
| `MODEL_PROVIDER`                  | Implemented (`disabled` \| `openai`); add `gemini` | Explicit provider selection; never silently falls back to another vendor. |
| `GEMINI_API_KEY`                  |                    **Proposed**                    | Server-only secret for Gemini API (never in frontend or Git).             |
| `GEMINI_MODEL`                    |                    **Proposed**                    | Explicitly pinned Gemini model ID (no silent default substitution).       |
| `GEMINI_EMBEDDING_MODEL`          |                    **Proposed**                    | Explicitly pinned embedding model ID (track vector dimensions in DB).     |
| `OPENAI_API_KEY` / `OPENAI_MODEL` |               Implemented (optional)               | Retained for optional OpenAI adapter and side-by-side evaluations.        |
| `MODEL_TIMEOUT_SECONDS`           |     Implemented (default `45`, range `1..50`)      | Bounds upstream call time below NestJS's `55s` timeout.                   |

4. **Error Normalization & Retries:**
   - All vendor exceptions (rate limits, auth failures, network drops, invalid responses) convert into `ProviderNotConfigured` (`503`) or `ProviderUnavailable` (`502`).
   - **Generation retries = 0** (avoids duplicate cost and prolonged student waits).
   - **Embedding/ingestion retries** (inside future background workers) use bounded exponential backoff with idempotent upserts keyed by `(document_id, chunk_index)`.
5. **Client Lifecycle:**
   - Today `routes.py` instantiates a provider per request and `OpenAIProvider` closes `AsyncOpenAI` in `finally`. For Gemini/high throughput, evaluate FastAPI lifespan-managed HTTP client pooling with proper shutdown hooks once traffic justifies it.

---

## 4. RAG and Academic Knowledge Architecture (Proposed)

RAG is **not yet implemented** in the repository. When built, it must preserve strict student ownership across both ingestion and retrieval:

### Phase A — Document Ingestion

1. **Authorized Upload:** Student uploads PDF/TXT/CSV via Next.js → NestJS (currently disabled; `student-materials` bucket `INSERT` policy is closed).
2. **Validation & Security Scan:** NestJS checks authentication, quota, extension, MIME type, **magic-byte file signature**, 10 MB limit, and malware scan.
3. **Private Storage:** Saved under `${student_id}/${document_id}/original.<ext>` in `student-materials`.
4. **Record & Dispatch:** NestJS creates `student_documents` row (`status = 'pending'`) and enqueues `document-ingestion` job (`StudentJob` containing IDs only, no file bytes).
5. **Safe Extraction (Worker):** Dedicated worker downloads file with scoped access, extracts text safely with strict page/time/memory limits (no macros, no embedded script execution, no SSRF).
6. **Cleaning & Chunking:** Normalizes whitespace, removes boilerplate headers/footers, and splits text semantically (respecting headings/paragraphs) with modest overlap while preserving `page_number` / `section_title` metadata.
7. **Embedding Generation:** Calls `EmbeddingProvider` in batches to produce vectors tagged with `embedding_model` and `embedding_dim`.
8. **Vector Storage (`pgvector`):** Stores rows in `document_chunks` containing `student_id`, `document_id`, `chunk_index`, `content`, `metadata`, `embedding`, and `ON DELETE CASCADE`. Marks document `ready` (or `failed` with sanitized reason).

### Phase B — Retrieval and Grounded Generation

1. **Authorized Query:** Student asks EduTutor a question referencing a lecture note.
2. **Ownership-Enforced Retrieval (NestJS):** NestJS embeds the query (via an internal FastAPI `/v1/embeddings` endpoint or approved provider call) and executes a PostgreSQL RPC filtered by **`student_id = verified_sub`** and optionally `document_id = ANY(requested_ids)` plus `status = 'ready'`.
3. **Bounded Reference Envelope:** Top-K chunks (truncated to a strict token budget) are sent to FastAPI inside `AgentRequest.references[]` (proposed schema extension).
4. **Untrusted Framing:** FastAPI wraps retrieved text inside a structured user-message JSON block labeled `untrusted_reference_excerpts`. Retrieved documents **never** become system instructions.
5. **Grounded Generation & Citations:** Gemini answers using the excerpts, explicitly states when the note does not contain the answer, and cites excerpt identifiers (e.g., `[doc:chunk]`).
6. **Citation Verification:** Response validator checks that every emitted citation ID exists in the supplied `references[]` set; hallucinated citation IDs are stripped or flagged.

---

## 5. Conceptual Memory Architecture (Proposed)

EduPilot AI distinguishes four strictly scoped memory tiers so private student information never bleeds across users or accumulates silently:

| Tier                                        | Scope                                                                        | Where Stored                                                    | Owner / Controller                                     |             Status              | Privacy Rule                                                                                                                   |
| :------------------------------------------ | :--------------------------------------------------------------------------- | :-------------------------------------------------------------- | :----------------------------------------------------- | :-----------------------------: | :----------------------------------------------------------------------------------------------------------------------------- |
| **1. Current Request Context**              | Single turn (`message`, `studyLevel`, `careerGoal`, optional `references[]`) | Ephemeral request RAM only                                      | NestJS builds; FastAPI formats                         | **Implemented** (refs proposed) | Dropped after response; never logged.                                                                                          |
| **2. Conversation History**                 | Single thread (last 20 turns of `ai_messages`)                               | PostgreSQL (`ai_messages`, RLS)                                 | Owned by student; written via `append_ai_turn`         |         **Implemented**         | Scoped to `(student_id, agent, conversation_id)`.                                                                              |
| **3. Session Memory**                       | Short-lived thread summary or active focus (e.g., current exam topic)        | Ephemeral cache or `ai_conversations` summary column (proposed) | NestJS manages lifecycle                               |          **Proposed**           | Scoped to one conversation; expires or regenerates safely.                                                                     |
| **4. Persistent Student-Controlled Memory** | Explicit study preferences (e.g., "prefers step-by-step math proofs")        | Dedicated PostgreSQL table `student_memories` (proposed, RLS)   | **Student explicitly approves, views, edits, deletes** |          **Proposed**           | Opt-in only; **no automatic storage of sensitive facts** (health, finances, grades, trauma); **never** shared across students. |

> **Governance Gate:** Persistent memory requires an approved product consent policy, retention duration, and student-facing view/edit/delete controls before implementation.
