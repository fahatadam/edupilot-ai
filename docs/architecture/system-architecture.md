# System architecture

The platform uses three independently deployable applications in a pnpm/Turborepo monorepo. Shared packages define UI primitives, constants, types, validation and API transport. This avoids premature service fragmentation while preserving clear deployment boundaries.

During the current frontend design phase, `NEXT_PUBLIC_APP_MODE=preview` (the default) selects a student dashboard backed by typed fictional fixtures and a layout-scoped React state provider. New dashboard features have no service transport; legacy feature services retain their existing typed preview adapter. Authored chat examples, sample lessons, progress and opportunities are explicitly labelled demonstrations. Student pages need no sessions, backend calls or model generation. Web gateways refuse service operations and auth pages skip provider/cookie reads. An explicit connected build restores the architecture below. See [frontend preview](../design/frontend-preview.md); backend, database and AI applications are preserved.

```mermaid
sequenceDiagram
  participant B as Student browser
  participant W as Next.js session gateway
  participant N as NestJS
  participant S as Supabase
  participant A as FastAPI
  participant M as Model provider
  B->>W: Same-origin request + HttpOnly session cookies
  W->>S: Refresh/verify session
  W->>N: Bearer access token + request ID
  N->>N: Verify JWT and student role
  N->>S: Student-scoped profile/history (RLS)
  N->>A: Internal bearer credential + scoped context
  A->>A: Validate request and registered agent
  A->>M: Controlled prompt, untrusted context and history
  M-->>A: Real model output
  A-->>N: Validated provider response
  N->>S: Atomic trusted turn persistence
  N-->>W: Student response
  W-->>B: Typed result or sanitized error
```

## Responsibility boundaries

Next.js owns rendering, interactions, server sessions and a narrowly allowlisted gateway. Authentication methods use Supabase Auth on the server. Privileged student operations use NestJS. Browser JavaScript never receives the AI internal secret, service-role key or model key.

NestJS owns verification, student permissions, business orchestration, database requests and the AI client. It independently verifies JWT signatures/claims and confirms the matched Auth user’s email before accepting protected requests. Normal database calls use the student JWT and anon project key. A separate service credential is restricted in code to trusted AI-turn writes after ownership checks and successful provider output.

FastAPI owns agent definitions, request/response schemas, provider abstraction and future retrieval orchestration. It has no database credential or direct browser API in this phase. Context is derived by NestJS from the authenticated student and placed in a user-message data envelope, never interpolated into system instructions. Identity is not sent to the model prompt.

## State, errors and privacy

TanStack Query exists within a student-session keyed provider. Logout clears cached private records, and a new student session gets a fresh cache. Interaction state uses React locally; private records are not persisted in browser localStorage.

Services return `{error:{code,message,requestId}}`. Request IDs are validated/generated and forwarded internally. Logs contain event, request ID, method, status and duration; no prompts, message contents, credentials or academic details.

Registration, verification and recovery use the existing Next.js server Auth client. Shared Zod schemas validate requests in the feature form and gateway. Non-credential registration metadata is projected by the Auth bootstrap trigger into separate private tables and removed from Auth metadata. Server-only encrypted flow cookies retain only pending email/cooldown or short-lived recovery permission; passwords and drafts are never persisted in browser storage. Provider-confirmed recovery events/OTPs, verified identity and a token-bound grant are required before password updates. See [the authentication experience](../design/authentication-experience.md).

NestJS rate limits by verified student identity, so students behind the same Next.js gateway do not share one quota. The initial limiter is process-local; multiple replicas require a shared limiter or an appropriately configured gateway.

## Decisions and trade-offs

- A modular NestJS application centralizes authorization. New modules extend it instead of adding unnecessary microservices.
- Native PostgREST requests keep the backend integration small and retain RLS. Generated database types should replace hand-maintained shapes as the schema stabilizes.
- The server session gateway adds one hop but keeps access tokens away from application browser state.
- Supabase asymmetric JWT verification requires ES256/RS256 signing keys. HS256 migration is an explicit deployment prerequisite.
- AI requests are synchronous with bounded timeouts. Durable jobs are deferred until document ingestion/notification work requires retries and idempotency.
- LangGraph, LlamaIndex and pgvector are deferred until concrete multi-step or retrieval needs appear.
- Institutional analytics and sandboxed student code execution are separate future capabilities; neither receives implicit private-data access.

See the database, API, AI and security documents for specific contracts.
