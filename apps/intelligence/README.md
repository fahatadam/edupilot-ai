# EduPilot AI Intelligence Service (`apps/intelligence`)

Private Python/FastAPI service responsible for AI orchestration, agent definitions, provider abstraction, context framing, and future RAG, document-processing, memory, safety, and evaluation capabilities.

This directory is the authoritative replacement for the former `apps/ai-engine/` service.

## Why It Exists Separately from NestJS

- **Single security boundary:** NestJS verifies student JWTs, confirmed emails, quotas, and conversation ownership under Supabase PostgreSQL RLS.
- **Least privilege for AI workloads:** The Intelligence Service holds **no** database credentials or `SUPABASE_SERVICE_ROLE_KEY`, accepts **no** direct browser traffic, and only serves authenticated internal calls from NestJS.
- **Independent scaling & runtime:** Python/FastAPI scales separately from Node.js/NestJS and isolates AI SDKs, prompt logic, and future document processing.

## Installation

From the repository root (uses `uv` and the committed `uv.lock`):

```sh
uv sync --frozen --extra dev --project apps/intelligence
```

Or standalone from `apps/intelligence/`:

```sh
uv sync --frozen --extra dev
```

## Configuration

Copy `.env.example` to `.env` inside `apps/intelligence/`:

- `APP_NAME` / `APP_VERSION` / `APP_ENV` (`development` | `test` | `staging` | `production`) / `APP_DEBUG` (must be `false` in staging/production).
- `HOST` (`127.0.0.1` locally; containers bind `0.0.0.0`) / `PORT` (default `8000`).
- `API_DOCS_ENABLED`: Optional override (defaults to `true` in dev/test, `false` in staging/production).
- `AI_ENGINE_SHARED_SECRET`: Unique random secret (≥32 chars) matching NestJS. Mandatory in staging/production; placeholders and whitespace are rejected.
- `MODEL_PROVIDER`: `disabled` (safe default), `openai` (implemented optional adapter), or `gemini` (implemented primary provider adapter).
- `OPENAI_API_KEY` / `OPENAI_MODEL`: Required only when `MODEL_PROVIDER=openai`.
- `GEMINI_API_KEY` / `GEMINI_MODEL`: Required only when `MODEL_PROVIDER=gemini`.
- `MODEL_TIMEOUT_SECONDS`: Bounded upstream timeout (`1..50`, default `45`).
- `LOG_LEVEL` (`INFO` default; external SDK/HTTP loggers pinned to `WARNING`) / `LOG_FORMAT` (`json` default; must be `json` in staging/production).
- `USAGE_TRACKING_ENABLED`: Enables centralized token/cost/model usage tracking, metrics, and safe usage logs (default `true`).
- `USAGE_IN_MEMORY_MAX_RECORDS`: Bounded local in-memory usage buffer (`1..1000000`, default `10000`).
- `MODEL_PRICING_JSON`: Operator-supplied, provider-verified pricing definitions as a JSON array; empty means usage is tracked but estimated cost is unavailable.
- `MAX_REQUEST_BYTES`: Streamed request size cap (default `1,000,000` bytes).
- `ALLOWED_HOSTS`: Optional comma-separated `TrustedHostMiddleware` allowlist (recommended in staging/production).

See [SECURITY.md](./SECURITY.md) for secret-handling rules, rotation procedures, and how to report suspected exposure.
See [AI token usage, cost, and model monitoring](../../docs/ai/usage-cost-monitoring.md) for the observability contracts, pricing configuration, persistence boundary, and privacy rules.

`Settings` loads `apps/intelligence/.env` relative to the package directory, regardless of caller working directory.

## Running Locally

From the repository root:

```sh
pnpm --filter @edupilot/intelligence dev
```

Or directly from `apps/intelligence/`:

```powershell
# Windows PowerShell
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
```

```sh
# macOS / Linux
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
```

## Health vs. Readiness vs. Provider Availability

- `GET /health` (**unauthenticated liveness**): Returns `{"status": "ok", "service": "edupilot-ai-engine"}`. Does **not** imply provider readiness or expose configuration.
- `GET /ready` (**authenticated readiness**): Protected by `verify_backend`; reports `internal_auth_configured`, `provider_configured`, and selected `provider` without leaking secrets or calling external APIs.
- Provider availability is never faked on startup and no external AI requests are sent during boot.

## Testing, Linting & Type Checking

From `apps/intelligence/`:

```sh
uv run --frozen --extra dev pytest tests -v
uv run --frozen --extra dev ruff check app tests
uv run --frozen --extra dev ruff format --check app tests
uv run --frozen --extra dev mypy app
```

From repository root:

```sh
pnpm test:ai
pnpm test:ai-core
pnpm test:bridge
```

## Folder Structure & Module Status

| Path                                          | Responsibility                                                                                                                        | Status                   |
| :-------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ | :----------------------- |
| `app/main.py`                                 | FastAPI app factory (`create_app`), middleware, exception handlers, lifespan                                                          | Implemented              |
| `app/api/`                                    | Thin HTTP router, dependencies, `/health`, `/ready`, `/v1/agents/respond`                                                             | Implemented              |
| `app/core/`                                   | Config, security (`verify_backend`), dependency-free `tokens.py`, logging, lifecycle, exceptions, constants, `PayloadLimitMiddleware` | Implemented              |
| `app/schemas/`                                | Strict Pydantic v2 contracts (`common`, `errors`, `agent`, `requests`, `responses`)                                                   | Implemented              |
| `app/agents/`                                 | `AgentDefinition`, `AGENTS` registry (`edututor`, `mentor`), `AgentOrchestrator`                                                      | Implemented (foundation) |
| `app/providers/`                              | `ModelProvider` Protocol, registry, factory, `adapters/openai.py`                                                                     | Implemented              |
| `app/providers/adapters/gemini.py`            | Structural placeholder for future Gemini adapter                                                                                      | Placeholder              |
| `app/services/`                               | `IntelligenceService`, `context_service`, `health_service`                                                                            | Implemented              |
| `app/usage/`                                  | Provider-independent token collection, pricing registry, Decimal cost calculator, bounded repository, usage tracker                    | Implemented              |
| `app/observability/`                          | Trusted usage context, central observability manager, metrics aggregates, safe structured logging, FastAPI wiring                      | Implemented              |
| `app/prompts/`                                | Versioned prompt templates & registry                                                                                                 | Reserved                 |
| `app/rag/`                                    | Retrieval-augmented generation pipeline                                                                                               | Reserved                 |
| `app/document_processing/`                    | Safe document extraction & chunking                                                                                                   | Reserved                 |
| `app/memory/`                                 | Student-controlled memory interfaces                                                                                                  | Reserved                 |
| `app/safety/`                                 | Deterministic input/output guardrails                                                                                                 | Reserved                 |
| `app/evaluation/`                             | Offline quality/grounding/injection evaluation                                                                                        | Reserved                 |
| `app/utils/`                                  | Small stateless utility helpers                                                                                                       | Reserved                 |
| `tests/{unit,integration,contract,fixtures}/` | Organized unit, API integration, and NestJS contract tests                                                                            | Implemented              |

## NestJS Communication Contract

- NestJS calls `POST {AI_ENGINE_URL}/v1/agents/respond` with `Authorization: Bearer {AI_ENGINE_SHARED_SECRET}` and `X-Request-Id`.
- Request body: `{ studentId, agent, message, history[], context: { studyLevel, careerGoal } }` (validated by `AgentRequest`, `extra="forbid"`).
- Response body: `{ content, provider, model }` (validated by `AgentResponse`).
- Student context and messages are always serialized into a user-role JSON envelope and never interpolated into system instructions. `studentId` is excluded from model prompts.

See [docs/architecture/intelligence-service-structure.md](../../docs/architecture/intelligence-service-structure.md) for the architectural diagram and dependency rules.
