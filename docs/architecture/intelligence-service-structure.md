# Intelligence Service Folder Structure (`apps/intelligence`)

> **Status:** Active Structural Foundation (Migrated from `apps/ai-engine/`)
> **Related Documents:**
> [Service README](../../apps/intelligence/README.md) ·
> [AI Architecture](./ai-architecture.md) ·
> [AI Engine Audit](./ai-engine-audit.md) ·
> [System Architecture](./system-architecture.md)

## 1. Migration Summary

The former `apps/ai-engine/` directory has been cleanly migrated into `apps/intelligence/` as the **single authoritative** Python/FastAPI Intelligence Service. There are no duplicate competing services.

Preserved without breaking changes:

- Operational liveness endpoint: `GET /health` (`{"status": "ok", "service": "edupilot-ai-engine"}`)
- Authenticated generation endpoint: `POST /v1/agents/respond` (exact NestJS Zod/Pydantic contract)
- Constant-time shared-secret verification (`AI_ENGINE_SHARED_SECRET`)
- Placeholder/whitespace credential rejection in `Settings` and `OpenAIProvider`
- `PayloadLimitMiddleware` (`max_request_bytes`, default `1,000,000` bytes) with correlation ID preservation and `X-Content-Type-Options: nosniff`
- Privacy-safe JSON logging with third-party HTTP/SDK loggers pinned to `WARNING`
- `uv.lock` integrity (distribution name `edupilot-ai-engine` retained in `pyproject.toml` until the next locked dependency maintenance update)

Added structural improvements:

- Clean `create_app()` factory and `core/lifecycle.py` lifespan hook
- Separate `GET /ready` endpoint (authenticated) distinguishing **liveness**, **readiness**, and **provider configuration** without calling external APIs
- Clean separation of `api/`, `core/`, `schemas/`, `agents/`, `providers/`, `services/`, and reserved domain packages (`prompts/`, `rag/`, `document_processing/`, `memory/`, `safety/`, `evaluation/`, `utils/`)
- Structural placeholder `app/providers/adapters/gemini.py` (raises `ProviderNotConfigured`; zero new SDK dependencies)
- Organized `tests/{unit,integration,contract,fixtures}/` suites
- Service-local `apps/intelligence/Dockerfile` alongside repo-root `infrastructure/docker/ai-engine.Dockerfile` (updated to build from `apps/intelligence/`)

---

## 2. Directory Tree

```text
apps/intelligence/
├── app/
│   ├── __init__.py
│   ├── main.py                      # create_app() factory, middleware, exception handlers
│   ├── api/
│   │   ├── __init__.py
│   │   ├── router.py                # Mounts health + versioned v1 routers
│   │   ├── dependencies.py          # Shared FastAPI DI factories
│   │   └── v1/
│   │       ├── __init__.py
│   │       ├── router.py            # /v1 prefix router
│   │       └── endpoints/
│   │           ├── __init__.py
│   │           ├── health.py        # GET /health (liveness) & GET /ready (readiness)
│   │           └── agents.py        # POST /v1/agents/respond (thin handler)
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py                # Pydantic Settings anchored to apps/intelligence/.env
│   │   ├── constants.py             # Shared constants & placeholder strings
│   │   ├── exceptions.py            # Domain exceptions (ProviderNotConfigured, ProviderUnavailable)
│   │   ├── lifecycle.py             # FastAPI lifespan hook (no boot-time LLM calls)
│   │   ├── logging.py               # Structured JSON logger + external logger clamp
│   │   ├── payload_limit.py         # Streamed body size guard + resolve_request_id
│   │   ├── security.py              # verify_backend HTTPBearer dependency
│   │   └── tokens.py                # Dependency-free constant-time compare_digest helper
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── common.py                # StrictModel (extra=forbid, trim whitespace)
│   │   ├── errors.py                # ErrorDetail, ErrorResponse
│   │   ├── agent.py                 # AgentId, HistoryMessage, StudentContext
│   │   ├── requests.py              # AgentRequest
│   │   └── responses.py             # AgentResponse, HealthResponse, ReadinessResponse
│   ├── agents/
│   │   ├── __init__.py
│   │   ├── base.py                  # Frozen AgentDefinition dataclass
│   │   ├── registry.py              # Static AGENTS map (edututor, mentor)
│   │   ├── orchestrator.py          # AgentOrchestrator
│   │   ├── edututor/agent.py        # Preserved EduTutor instructions
│   │   ├── mentor/agent.py          # Preserved Mentor instructions
│   │   └── future/__init__.py       # Reserved
│   ├── providers/
│   │   ├── __init__.py
│   │   ├── base.py                  # ModelProvider Protocol
│   │   ├── registry.py              # PROVIDER_BUILDERS map
│   │   ├── factory.py               # build_provider & is_provider_configured
│   │   └── adapters/
│   │       ├── __init__.py
│   │       ├── openai.py            # Implemented optional OpenAI Responses adapter
│   │       └── gemini.py            # Placeholder for future primary Gemini adapter
│   ├── services/
│   │   ├── __init__.py
│   │   ├── intelligence_service.py  # Coordinates context framing + orchestrator
│   │   ├── context_service.py       # Untrusted JSON user-envelope builder (omits studentId)
│   │   └── health_service.py        # Liveness vs. readiness checks
│   ├── prompts/__init__.py          # Reserved
│   ├── rag/__init__.py              # Reserved
│   ├── document_processing/__init__.py  # Reserved
│   ├── memory/__init__.py           # Reserved
│   ├── safety/__init__.py           # Reserved
│   ├── evaluation/__init__.py       # Reserved
│   └── utils/__init__.py            # Reserved
├── tests/
│   ├── conftest.py
│   ├── unit/
│   │   ├── test_security_core.py    # Dependency-free unittest token tests
│   │   ├── test_config_and_providers.py
│   │   └── test_orchestration.py
│   ├── integration/
│   │   └── test_api.py
│   ├── contract/
│   │   └── test_contracts.py
│   └── fixtures/__init__.py
├── .env.example
├── .gitignore
├── Dockerfile
├── package.json
├── pyproject.toml
├── uv.lock
└── README.md
```

---

## 3. Component & Dependency Diagram

```mermaid
flowchart TB
    Nest["NestJS Backend (Authorization & RLS Owner)"]

    subgraph API ["app/api/ (Thin HTTP Boundary)"]
        Router["router.py & v1/router.py"]
        HealthEP["endpoints/health.py (/health, /ready)"]
        AgentsEP["endpoints/agents.py (/v1/agents/respond)"]
        Deps["dependencies.py"]
    end

    subgraph Core ["app/core/ (Cross-Cutting)"]
        Config["config.py & constants.py"]
        Sec["security.py & tokens.py"]
        Limit["payload_limit.py"]
        Log["logging.py & exceptions.py"]
        Life["lifecycle.py"]
    end

    subgraph Services ["app/services/ (Coordination)"]
        IntelSvc["intelligence_service.py"]
        CtxSvc["context_service.py"]
        HealthSvc["health_service.py"]
    end

    subgraph Agents ["app/agents/"]
        Orch["orchestrator.py"]
        Reg["registry.py & base.py"]
    end

    subgraph Providers ["app/providers/"]
        Proto["base.py (ModelProvider Protocol)"]
        Fact["factory.py & registry.py"]
        OpenAI["adapters/openai.py (Implemented)"]
        Gemini["adapters/gemini.py (Placeholder)"]
    end

    subgraph Reserved ["Reserved Domain Packages"]
        Future["prompts / rag / document_processing / memory / safety / evaluation / utils"]
    end

    Nest -->|"Bearer Shared Secret + X-Request-Id"| Limit --> Router
    Router --> HealthEP --> HealthSvc
    Router --> AgentsEP --> Deps --> IntelSvc
    AgentsEP --> Sec
    HealthEP --> Sec
    HealthSvc --> Fact
    IntelSvc --> CtxSvc
    IntelSvc --> Orch
    Orch --> Reg
    Orch --> Proto
    Deps --> Fact
    Fact --> Proto
    Fact --> OpenAI
    Fact -.-> Gemini
    Config --> Fact
    Log -.-> API
    Life -.-> API
    IntelSvc -.-> Future
```

---

## 4. Dependency Direction Rules

1. `app/api/` depends only on `app/schemas/`, `app/api/dependencies.py`, `app/core/security.py`, and `app/services/`. Route handlers contain zero prompt logic or SDK imports.
2. `app/services/` coordinates `app/agents/`, `app/services/context_service.py`, and `app/providers/` readiness helpers.
3. `app/agents/` depends only on `app/providers/base.py` (`ModelProvider` Protocol) — never on OpenAI or Gemini SDKs.
4. `app/providers/adapters/*` implement `ModelProvider` and translate vendor exceptions into `app/core/exceptions.py`.
5. `app/core/` never imports business logic from `agents/`, `services/`, or `api/`.
6. `app/core/tokens.py` remains strictly dependency-free so `python infrastructure/scripts/test-ai-core.py` runs under bare system Python.
7. `app/schemas/` contains pure Pydantic v2 contracts with `extra="forbid"` to prevent circular dependencies and field injection.

---

## 5. Future Extension Guidance

- **Adding Gemini:** Implement `google-genai` inside `app/providers/adapters/gemini.py`, update `is_provider_configured()` in `app/providers/factory.py`, add dependency lock updates via `uv`, and verify data-retention controls before enabling `MODEL_PROVIDER=gemini`.
- **Adding an agent:** Create `app/agents/<name>/agent.py` with immutable instructions, register it in `app/agents/registry.py`, extend `AgentId` in `app/schemas/agent.py` and `@edupilot/validators`, and add orchestration/contract tests.
- **Adding RAG / Memory / Document Processing:** Keep PostgreSQL/RLS ownership queries in NestJS; keep FastAPI free of database credentials. Add worker entrypoints separately when durable async ingestion is built.
