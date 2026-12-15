# AI Engine Foundation Audit and Verification

**Phase 1, Task 1 — Intelligence Engine Foundation Audit, Verification and Stabilisation**
**Branch:** `feat/phase-1-ai-foundation`
**Scope:** `apps/ai-engine/`, `apps/backend/` internal AI integration, `packages/validators/`, `infrastructure/docker/`, and existing architecture/security/testing documentation.

---

## 1. Executive Summary

The EduPilot AI intelligence engine (`apps/ai-engine`) provides a clean, security-conscious Python 3.13 / FastAPI service boundary designed strictly as an internal service behind the NestJS backend (`apps/backend`) and Next.js same-origin session gateway (`apps/web`).

Local setup from `apps/ai-engine/uv.lock` and workspace `pnpm-lock.yaml` succeeded. All existing and newly added foundation checks—including `pnpm test:ai` (36 Pytest cases), `pnpm test:ai-core` (6 `unittest` cases), `pnpm test:bridge` (live NestJS `AiEngineClient` to live FastAPI `uvicorn` probe), `pnpm test` (167 Vitest tests across 25 files), `pnpm test:foundation` (18 dependency-free Node security tests), `ruff`, `mypy`, `eslint`, and `turbo typecheck`—passed after the final edit.

During the audit, several foundation gaps were identified and stabilized without introducing Phase 2+ features:

1. **Empty and placeholder OpenAI credentials (`app/llm/openai_provider.py`)**: `Settings.openai_api_key` defaults to `SecretStr("")` when Compose passes `OPENAI_API_KEY=${OPENAI_API_KEY:-}`, and `bool(SecretStr(""))` evaluates to `True` in Pydantic v2. Empty, whitespace-only, and `.env.example` placeholder credentials now raise `ProviderNotConfigured` (HTTP 503) instead of initializing `AsyncOpenAI` with an invalid key.
2. **Configuration anchoring and placeholder secret rejection (`app/core/config.py`)**: `Settings` now resolves `env_file` relative to `apps/ai-engine/.env` rather than the caller's working directory, and rejects whitespace-only or `.env.example` placeholder `AI_ENGINE_SHARED_SECRET` values.
3. **Oversized payload boundary consistency (`app/core/payload_limit.py`, `app/main.py`)**: `PayloadLimitMiddleware` now validates `Content-Length` before buffering streamed chunks, preserves valid `X-Request-Id` UUID headers on 413 responses via a shared `resolve_request_id` helper, and sets `X-Content-Type-Options: nosniff` consistently.
4. **Third-party debug log guard (`app/core/logging.py`)**: `httpx`, `httpcore`, and `openai` loggers are pinned to `WARNING` so enabling `LOG_LEVEL=DEBUG` cannot emit HTTP request URLs or headers.

---

## 2. Existing Implementation Inventory

### 2.1 `apps/ai-engine` Module Map

| Path                                                                                           | Responsibility                                                                                                                                                                                                       | Status                             |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `app/main.py`                                                                                  | FastAPI initialization, OpenAPI/Swagger toggle (`app_env != "production"`), HTTP correlation middleware, structured error handlers (`401`, `403`, `422`, `502`, `503`, `500`), `PayloadLimitMiddleware` registration | Implemented & verified             |
| `app/api/routes.py`                                                                            | `GET /health` operational liveness check and `POST /v1/agents/respond` authenticated endpoint                                                                                                                        | Implemented & verified             |
| `app/core/config.py`                                                                           | Pydantic `Settings` (`APP_ENV`, `PORT`, `LOG_LEVEL`, `AI_ENGINE_SHARED_SECRET`, `MODEL_PROVIDER`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `MODEL_TIMEOUT_SECONDS`)                                                         | Implemented, stabilized & verified |
| `app/core/auth.py`                                                                             | `verify_backend` FastAPI dependency using `HTTPBearer(auto_error=False)`; rejects missing/non-Bearer tokens with `401`, unconfigured secret with `503`, mismatched tokens with `401`                                 | Implemented & verified             |
| `app/core/tokens.py`                                                                           | Dependency-free constant-time comparison (`secrets.compare_digest`) rejecting empty strings and non-matching credentials                                                                                             | Implemented & verified             |
| `app/core/errors.py`                                                                           | `ProviderNotConfigured` (503) and `ProviderUnavailable` (502) domain exceptions                                                                                                                                      | Implemented & verified             |
| `app/core/logging.py`                                                                          | `JsonFormatter` emitting only `timestamp`, `level`, `event`, `request_id`, `method`, `status`, `duration_ms`                                                                                                         | Implemented, stabilized & verified |
| `app/core/payload_limit.py`                                                                    | Pure ASGI middleware bounding request bodies to `1,000,000` bytes (with and without `Content-Length`) and shared `resolve_request_id` helper                                                                         | Implemented, stabilized & verified |
| `app/schemas/agents.py`                                                                        | Strict Pydantic models (`extra="forbid"`, `str_strip_whitespace=True`): `AgentRequest`, `HistoryMessage`, `StudentContext`, `AgentResponse`                                                                          | Implemented & verified             |
| `app/agents/registry.py`                                                                       | Static `AGENTS` registry mapping `"edututor"` and `"mentor"` identifiers                                                                                                                                             | Implemented & verified             |
| `app/agents/edututor/agent.py`                                                                 | System instructions separating untrusted data, prohibiting hallucinated citations and unavailable tool claims                                                                                                        | Implemented & verified             |
| `app/agents/mentor/agent.py`                                                                   | Academic/career mentoring instructions distinguishing suggestions from verified facts and enforcing student privacy                                                                                                  | Implemented & verified             |
| `app/services/agent_service.py`                                                                | Resolves registered agent, builds JSON data envelope (`student_context`, `student_message`) as user content without sending `studentId` to the model prompt                                                          | Implemented & verified             |
| `app/llm/provider.py`                                                                          | `ModelProvider` `typing.Protocol` (`async def generate(...) -> AgentResponse`)                                                                                                                                       | Implemented                        |
| `app/llm/factory.py`                                                                           | `build_provider(settings)`: instantiates `OpenAIProvider` only when `model_provider == "openai"`; otherwise raises `ProviderNotConfigured`                                                                           | Implemented & verified             |
| `app/llm/openai_provider.py`                                                                   | `AsyncOpenAI` Responses API adapter (`store=False`, `max_retries=0`, `max_output_tokens=2000`), closes client in `finally`, maps `APIError`/`ValidationError` to `ProviderUnavailable`                               | Implemented, stabilized & verified |
| `app/agents/future/`, `app/rag/`, `app/memory/`, `app/document_processing/`, `app/evaluation/` | Empty package placeholders (`__init__.py`) reserved for later phases                                                                                                                                                 | Intentionally deferred             |

### 2.2 End-to-End Internal Communication Path

1. **Browser → Next.js (`apps/web/app/api/backend/[...path]/route.ts`)**:
   - In default `NEXT_PUBLIC_APP_MODE=preview`, the gateway blocks service forwarding (`503 FRONTEND_PREVIEW`).
   - In `connected` mode, it verifies the HttpOnly Supabase session and email confirmation (`email_confirmed_at`), validates mutating `Origin`, enforces a 40,000-byte streamed body limit, generates a UUID `X-Request-Id`, and forwards only the student's Supabase access token to NestJS (`API_INTERNAL_URL`).
   - Browser JavaScript never receives `AI_ENGINE_SHARED_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, or `OPENAI_API_KEY`.
2. **Next.js → NestJS (`apps/backend/src/modules/ai/`)**:
   - `AuthGuard` and `TokenVerifier` independently verify the Supabase JWT (RS256/ES256 via JWKS, issuer, audience `authenticated`, UUID `sub`, expiry) and re-verify confirmed email via `/auth/v1/user`. Only `role === 'student'` is permitted (`403` for `institutional`/`admin`).
   - `AiController` validates input with `ZodPipe(aiRequestSchema)` (rejecting browser-supplied `studentId` and unknown fields) and applies per-student rate limiting (`10` requests / `60s` via `StudentThrottlerGuard`).
   - `AiService` checks `forAiWrites()` (`SUPABASE_SERVICE_ROLE_KEY`) before calling the AI engine, verifies conversation ownership and matching `agent` under student RLS, loads the student's `study_level` and `career_goal`, calls `AiEngineClient.respond(...)`, and atomically persists turns via `rpc/append_ai_turn` only after a valid response.
3. **NestJS → FastAPI (`apps/backend/src/integrations/ai-engine/ai-engine.client.ts`)**:
   - Validates outbound payload against `internalAiRequestSchema` (`@edupilot/validators`).
   - Sends `POST {AI_ENGINE_URL}/v1/agents/respond` with `Authorization: Bearer {AI_ENGINE_SHARED_SECRET}` and `X-Request-Id`, bounded by `AI_TIMEOUT_MS` (default `55000` ms).
   - Maps HTTP `503` to `ServiceUnavailableException`, timeouts/aborts to `GatewayTimeoutException` (`504`), other non-OK statuses or invalid `internalAiResponseSchema` JSON to `BadGatewayException` (`502`).

### 2.3 Container & Tooling Configuration

- `infrastructure/docker/ai-engine.Dockerfile` builds with `python:3.13-slim`, `uv==0.13.7`, `uv sync --frozen --no-default-groups --no-editable`, runs as non-root `edupilot` (UID `10001`), and launches `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log`.
- `infrastructure/docker/compose.yaml` places `ai-engine` on the internal `application` bridge network using `expose: ['8000']` (no host `ports` mapping) and checks `/health` before starting `backend`.

---

## 3. What Works Correctly (Verified)

The following behaviors were executed and verified in this environment after the final edit:

- **Locked Python environment & package metadata**: `uv sync --frozen --extra dev --project apps/ai-engine` installed 41 locked packages under Python `3.13.18` in `apps/ai-engine/.venv`.
- **FastAPI operational startup & `/health`**: Live `uvicorn` process starts cleanly and responds `200 OK` with `{"status":"ok","service":"edupilot-ai-engine"}`, `X-Request-Id` UUID header, and `X-Content-Type-Options: nosniff`, exposing no secrets or config.
- **Internal authentication**: Requests to `POST /v1/agents/respond` without an `Authorization` header or with an invalid bearer token are rejected with `401 UNAUTHORIZED` (`{"error":{"code":"UNAUTHORIZED","message":"...","requestId":"..."}}`). Valid backend credentials are accepted. Missing `AI_ENGINE_SHARED_SECRET` fails closed with `503 SERVICE_UNAVAILABLE`.
- **Input & payload boundaries**: Invalid UUIDs, empty messages, unknown agents, `system`-role history entries, and extra fields are rejected with `422 INVALID_INPUT`. Requests exceeding `1,000,000` bytes (with `Content-Length` or streamed) are rejected with `413 PAYLOAD_TOO_LARGE` while preserving `X-Request-Id` and `nosniff`.
- **Safe disabled / unconfigured provider behavior**: `MODEL_PROVIDER=disabled` returns `503 PROVIDER_NOT_CONFIGURED` with no fabricated assistant text. `MODEL_PROVIDER=openai` with missing, empty, whitespace, or placeholder credentials raises `ProviderNotConfigured`.
- **NestJS-to-FastAPI bridge**: `pnpm test:bridge` built `@edupilot/*` packages and `@edupilot/backend`, spawned a real FastAPI `uvicorn` server, verified `401` on unauthenticated calls, and verified `AiEngineClient.respond` mapped the authenticated disabled-provider response to HTTP `503`.
- **Privacy in logs & responses**: Structured `JsonFormatter` logs omit request bodies, student prompts, context, and authorization tokens; error responses omit echoed prompt text.

---

## 4. What Is Incomplete (Expected for Current Phase)

- **Future AI modules**: `app/rag/`, `app/memory/`, `app/document_processing/`, `app/evaluation/`, and `app/agents/future/` contain only empty `__init__.py` markers. Document ingestion, pgvector retrieval, persistent student memory, automated AI evaluation pipelines, quiz/study-plan generation, and external tools are intentionally deferred.
- **Live model provider execution**: No real OpenAI API calls were made in this task; `OpenAIProvider` error handling and `client.close()` cleanup were verified with mocked failure fixtures only.
- **Unverified runtime infrastructure**: Docker image builds (`ai-engine.Dockerfile`, `compose.yaml`), Supabase database migrations, `pgTAP` RLS assertions (`pnpm test:db`), and live connected-mode NestJS-to-Supabase persistence were not executed in this task.

---

## 5. Architectural Risks and Security Concerns

1. **Provider retention vs `store=False`**: `OpenAIProvider` sets `store=False`, which disables application-side response persistence, not necessarily provider abuse-monitoring retention. Account-level data-control/zero-retention terms must be reviewed before student pilot access.
2. **NestJS `AiEngineClient` timeout/status mapping**: FastAPI maps `APITimeoutError` (subclass of `APIError`) to `502 PROVIDER_UNAVAILABLE` rather than `504`, and `AiEngineClient` only forwards `503` specifically while collapsing all other non-OK statuses (including `504`) to `502 BadGatewayException`. True `504` responses from NestJS currently only trigger when NestJS's own `AI_TIMEOUT_MS` (`55s`) aborts `fetch` (after FastAPI's `MODEL_TIMEOUT_SECONDS` default of `45s` would already have raised `502`).
3. **Readiness vs liveness separation**: `GET /health` reports process liveness only (even if `AI_ENGINE_SHARED_SECRET` is unset or `MODEL_PROVIDER=disabled`). This is intentional for container liveness, so deployment pipelines must still verify environment readiness separately.
4. **Placeholder secret check scope**: `apps/ai-engine` now rejects the `.env.example` shared-secret placeholder, whereas `apps/backend/src/config/environment.ts` currently validates only `min(32)` without rejecting the placeholder string.
5. **Process-local rate limiting in NestJS**: `StudentThrottlerGuard` stores quotas in NestJS process memory; multi-replica deployment requires a shared store (e.g., Redis) before horizontal scaling.
6. **Per-request `AsyncOpenAI` client lifecycle**: `OpenAIProvider` constructs and closes a fresh `AsyncOpenAI` client per request (`finally: await self.client.close()`). Under higher concurrency, a shared lifespan-managed HTTP client pool will improve TLS reuse.
7. **Script portability (`test:ai-core`, `verify:foundation`)**: `package.json` invokes bare `python` for `test:ai-core` and `verify:foundation` (unlike `test:ai`, which uses `infrastructure/scripts/run-ai.mjs` to auto-select `apps/ai-engine/.venv`). On Windows hosts without a global `python` binary on `PATH`, those two scripts require `.venv\Scripts` or Python on `PATH`.

---

## 6. Verification Report (Post-Final-Edit Results)

| Check / Command                                                                                        | Scope                                                                                                                                                     | Result                                                         |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `uv run --frozen --extra dev pytest tests -v` (`apps/ai-engine`)                                       | Unit + FastAPI integration (36 cases: auth core, health, correlation, 401/413/422/503/502, config, provider guard, prompt privacy, agent service)         | **36 passed** (4.64s, 1 Starlette `httpx` deprecation warning) |
| `pnpm test:ai`                                                                                         | Workspace runner (`run-ai.mjs -m pytest apps/ai-engine/tests`)                                                                                            | **36 passed**                                                  |
| `pnpm test:ai-core`                                                                                    | Dependency-free internal token comparison (`test-ai-core.py`)                                                                                             | **6 passed**                                                   |
| `pnpm test:bridge`                                                                                     | Real NestJS `AiEngineClient` to live FastAPI `uvicorn` probe                                                                                              | **Passed** (`401` unauthenticated, `503` disabled provider)    |
| `pnpm test`                                                                                            | Workspace JS/TS tests (`vitest run`: validators, api-client, backend, web/gateway)                                                                        | **167 passed across 25 files**                                 |
| `pnpm test:foundation`                                                                                 | Dependency-free Node security suite (redirects, origins, streamed UTF-8 body limits)                                                                      | **18 passed**                                                  |
| `pnpm verify:foundation`                                                                               | Static manifest, Python AST (33 files), and migration table/policy checks                                                                                 | **Passed**                                                     |
| `uv run --frozen --extra dev ruff check app tests`                                                     | Python lint                                                                                                                                               | **Passed**                                                     |
| `uv run --frozen --extra dev ruff format --check app tests`                                            | Python formatting (`33` files)                                                                                                                            | **Passed**                                                     |
| `uv run --frozen --extra dev mypy app`                                                                 | Strict Python type check (`30` source files)                                                                                                              | **Passed**                                                     |
| `pnpm lint`                                                                                            | Repository ESLint                                                                                                                                         | **Passed**                                                     |
| `pnpm typecheck`                                                                                       | Turborepo workspace typecheck (`13` tasks including `apps/ai-engine` mypy)                                                                                | **13/13 tasks passed**                                         |
| `pnpm exec prettier --check docs/architecture/ai-engine-audit.md docs/architecture/ai-architecture.md` | Prettier formatting check for added/updated documentation (note: repo-wide `pnpm format:check` fails on Windows CRLF checkouts across 303 existing files) | **Passed**                                                     |

### Live FastAPI Demonstration Evidence

Executed against `uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log` with `APP_ENV=development` and `MODEL_PROVIDER=disabled`:

```text
1. GET /health => 200 {"status":"ok","service":"edupilot-ai-engine"}
2. POST /v1/agents/respond (no auth) => 401 {"error":{"code":"UNAUTHORIZED","message":"Backend authentication required.","requestId":"8a9a63bb-a853-4443-a338-d014d26937ed"}}
3. POST /v1/agents/respond (bad auth) => 401 {"error":{"code":"UNAUTHORIZED","message":"Invalid backend authentication.","requestId":"15db27ce-dcfd-414c-ab08-3ea6de424e7b"}}
4. POST /v1/agents/respond (invalid input) => 422 {"error":{"code":"INVALID_INPUT","message":"Check your request fields.","requestId":"33333333-3333-4333-8333-333333333333"}}
5. POST /v1/agents/respond (disabled provider) => 503 {"error":{"code":"PROVIDER_NOT_CONFIGURED","message":"A model provider is not configured.","requestId":"44444444-4444-4444-8444-444444444444"}}
```

Operational logs emitted:

```json
{"timestamp": "2026-12-15T05:12:24.674266+00:00", "level": "INFO", "event": "http_request", "request_id": "01e9abed-1df0-481e-96fe-17763fef5556", "method": "GET", "status": 200, "duration_ms": 5}
{"timestamp": "2026-12-15T05:12:24.681473+00:00", "level": "INFO", "event": "http_request", "request_id": "8a9a63bb-a853-4443-a338-d014d26937ed", "method": "POST", "status": 401, "duration_ms": 5}
{"timestamp": "2026-12-15T05:12:24.685612+00:00", "level": "INFO", "event": "http_request", "request_id": "15db27ce-dcfd-414c-ab08-3ea6de424e7b", "method": "POST", "status": 401, "duration_ms": 2}
{"timestamp": "2026-12-15T05:12:24.689712+00:00", "level": "INFO", "event": "http_request", "request_id": "33333333-3333-4333-8333-333333333333", "method": "POST", "status": 422, "duration_ms": 2}
{"timestamp": "2026-12-15T05:12:24.693459+00:00", "level": "INFO", "event": "http_request", "request_id": "44444444-4444-4444-8444-444444444444", "method": "POST", "status": 503, "duration_ms": 2}
```

---

## 7. Recommended Next Steps

1. **Docker & Supabase baseline verification**: Build `ai-engine.Dockerfile` / `compose.yaml` and run `supabase test db` once container registry access is available.
2. **Backend placeholder secret guard & timeout alignment**: Mirror the placeholder-secret check in `apps/backend/src/config/environment.ts` and align FastAPI `APITimeoutError` (`504`) with `AiEngineClient` so upstream timeouts surface consistently as `504`.
3. **Provider integration & evaluation (Phase 1 Next)**: When authorized to enable a live model provider, verify account data-control settings, evaluate EduTutor and Mentor prompt grounding/injection resistance on synthetic fixtures, and consider lifespan-managed HTTP client pooling.
4. **Phase 2+ retrieval & ingestion**: Implement `document_processing/`, `rag/`, `memory/`, and `evaluation/` strictly behind NestJS-verified student ownership and RLS boundaries.
