# EduPilot AI

**Learn Smarter. Research Better. Build Your Future.**

EduPilot AI connects academic assistance, practical skills and career development for Nigerian university students. The initial pilot institution is Federal University Dutse (FUD).

This repository establishes the student MVP architecture. It does not implement the entire eleven-module ecosystem or claim production readiness.

**Current development phase: frontend only.** Run `pnpm dev` (`pnpm.cmd dev` on PowerShell) and open `http://localhost:3000/dashboard`. The frontend defaults to a clearly labelled preview with fictional data and local interactions; it makes no backend, Supabase Auth or AI requests. No credentials or Python setup are needed. See [frontend preview](docs/design/frontend-preview.md) for supported interactions and how to reconnect later.

## Product scope

The first phase covers authentication, student onboarding and profiles, the student dashboard, EduTutor, EduPilot Mentor, Learning Academy and basic portfolios.

The long-term ecosystem adds ResearchMate, DataLab, EduWorkspace, EduTalent Network, OpportunityHub, CareerPilot, Global Student Network and the Institutional Dashboard. ResearchMate, DataLab and EduWorkspace have frontend preview implementations; EduTalent Network, OpportunityHub, CareerPilot and Global Student Network display coming-soon states.

The frontend student dashboard includes a responsive application shell, EduTutor and Mentor demonstrations, twelve sample courses with 48 original written lessons, an editable portfolio and unpublished preview, student profile, activity, settings, themes, notifications, support and four Coming Soon pages. Most dashboard changes live in React memory and reset on reload; EduWorkspace sample records persist in browser localStorage for local preview. Chat examples, metrics, ratings, proficiency and opportunities are explicitly labelled fictional demonstrations. See [the dashboard implementation record](docs/design/student-dashboard.md).

EduWorkspace provides an eight-route academic productivity preview at `/dashboard/workspace`: dashboard, documents, document editor, notes, tasks and assignments, academic projects, calendar and study planner, and a file and resource library. Local CRUD, Markdown-style document editing, TXT export, browser-only file previews and project cross-module identifiers are implemented. AI assistance, backend persistence, PDF/DOCX export and external calendar syncing remain pending. See [the EduWorkspace implementation record](docs/design/eduworkspace.md).

Existing connected-mode paths retain profile updates, private conversation history, real configured AI generation, published course discovery/enrolment and portfolio creation/deletion with explicit visibility. Document ingestion/RAG, generated quizzes, real lesson delivery, advanced roadmap services, notification delivery and public portfolio publication remain deferred. The new dashboard UI has no service transport and is reserved for frontend review until those integrations are implemented separately.

## Architecture

```mermaid
flowchart LR
  Student --> Web["Next.js frontend + session gateway"]
  Web --> Backend["NestJS REST API"]
  Backend --> Auth["Supabase Auth / JWKS"]
  Backend --> DB["Supabase PostgreSQL + RLS"]
  Backend --> Engine["Private FastAPI AI engine"]
  Engine --> Provider["Explicitly configured model provider"]
```

The browser uses a same-origin Next.js gateway. Supabase sessions live in HttpOnly cookies, and access tokens are forwarded server-side. NestJS verifies signatures, issuer, audience, expiration and identity independently. Database requests normally use the student token so RLS applies. A restricted server credential is used for trusted AI turn persistence. The AI engine authenticates the backend and has no direct database credential in this phase.

## Stack and repository

- Frontend: Next.js App Router, React, strict TypeScript, Tailwind CSS, Radix/shadcn-style owned UI, Lucide, Framer Motion, React Hook Form, Zod, TanStack Query and Recharts.
- Backend: NestJS, REST, Swagger, Zod, class-validator, Pino and per-student rate limiting.
- AI: Python, FastAPI, Pydantic, a provider interface and optional OpenAI adapter. LangGraph/LlamaIndex and pgvector are deferred until agent workflows and retrieval need them. Pandas/NumPy are optional data extras.
- Infrastructure: Supabase PostgreSQL/Auth/Storage, pnpm, Turborepo, Docker, GitHub Actions, Vitest, Playwright and Pytest.

```text
apps/
  web/           app/, components/, data/, features/, hooks/, lib/, stores/, types/, public/
  backend/       src/{modules,common,config,database,integrations,queues,events,jobs}, tests/
  intelligence/  app/{api,core,schemas,agents,providers,services,prompts,rag,document_processing,memory,safety,evaluation,utils}, tests/
packages/        types, validators, api-client, ui, config, constants
supabase/        migrations, functions, tests, seed.sql, config.toml
infrastructure/  docker, deployment, monitoring, scripts
docs/            product, architecture, design, security, testing, deployment
tests/           integration, end-to-end, performance
.github/         workflows
```

## Prerequisites

For frontend development, use Node.js **24 LTS**, pnpm 10.32.1 and Git. Node 22.18+ is supported. Full-stack work additionally uses Python 3.12 or 3.13, uv 0.13.7 and Docker Desktop for local Supabase. The verification environment has Node 26.2 and Python 3.13.7. Use Supabase CLI 3.0.0 for database development; the local mail configuration uses its `local_smtp` section.

Registry access is necessary for the initial installation. Published stable releases were verified in the registry, and `pnpm-lock.yaml` plus the cross-platform `apps/intelligence/uv.lock` record dependency resolution. Next.js 16/React 19, NestJS 11 and TypeScript 5 form the verified compatible application baseline. Development tooling uses supported ESLint 10; shared UI and tests use one React version.

## Installation

From the repository root:

```sh
corepack enable
corepack prepare pnpm@10.32.1 --activate
pnpm install --frozen-lockfile
pnpm dev
```

Frontend preview requires no environment file. To make the setting explicit, copy `apps/web/.env.example` to `apps/web/.env.local`; it defaults to `NEXT_PUBLIC_APP_MODE=preview`. For full-stack development later, also install uv and run `uv sync --frozen --extra dev --project apps/intelligence`.

The development scripts automatically use `apps/intelligence/.venv` when present. Activation is optional for manual Python commands:

```powershell
# Windows PowerShell
apps/intelligence/.venv/Scripts/Activate.ps1
# If local policy blocks activation, invoke .venv/Scripts/python.exe directly.
apps/intelligence/.venv/Scripts/python.exe -m pytest apps/intelligence/tests
```

```sh
# macOS/Linux
source apps/intelligence/.venv/bin/activate
python -m pytest apps/intelligence/tests
```

PowerShell can block npm/pnpm script wrappers. Use `pnpm.cmd` and `npm.cmd` in that case; changing system execution policy is unnecessary.

## Environment and database

The following service configuration is needed only when reconnecting. Set `NEXT_PUBLIC_APP_MODE=connected` in `apps/web/.env.local`, configure the commented Supabase/auth settings, and restart development or rebuild production. Copy each service's `.env.example` to its `.env`. Root `.env` is used by Docker Compose only; its mode must also be set to `connected` and web rebuilt for integration.

For a local database:

```sh
supabase start
supabase db reset
```

Use the local anon and service-role keys displayed by your own Supabase instance. Configure asymmetric Supabase signing keys (ES256 or RS256) for JWT verification; legacy HS256 tokens are deliberately rejected. Email confirmation is enabled in the local config. Configure callback URLs and email templates as described in [the deployment guide](docs/deployment/deployment-guide.md).

No credentials are generated or committed by this foundation. In preview mode, all frontend pages work with local example data regardless of service settings. In connected mode, account access is unavailable without Supabase configuration. AI generation remains disabled until a provider, model, shared secret and trusted conversation storage are configured.

Every variable and its visibility is documented in [environment configuration](docs/deployment/environment-configuration.md).

## Development

After the locked dependencies are installed:

```sh
pnpm dev              # frontend only, disconnected preview by default
pnpm dev:web          # frontend only
pnpm dev:full         # all three apps, for later full-stack development
pnpm dev:backend      # backend only
# Intelligence Service only, from apps/intelligence:
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
```

URLs: frontend `http://localhost:3000`; backend health `http://localhost:4000/v1/health`; backend Swagger `http://localhost:4000/docs`; AI health `http://localhost:8000/health`.

The Compose alternative is `docker compose -f infrastructure/docker/compose.yaml up --build`. Run Supabase CLI separately. The engine has no published host port in Compose.

## Quality and build commands

```sh
pnpm check:web        # frontend/shared lint and types; frontend/gateway tests
pnpm build:web        # frontend and shared packages only
pnpm test:web         # frontend/gateway tests without building the backend
pnpm lint
pnpm typecheck
pnpm test
pnpm test:foundation
pnpm test:ai-core
pnpm test:ai
pnpm test:db
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build            # frontend only
pnpm build:full       # all applications
pnpm format
pnpm format:check
```

The root JavaScript test command builds shared packages and the backend before running Vitest; backend integration tests use native compiled decorator metadata. Backend builds emit fresh output to avoid stale incremental state after cleaning. Python scripts select the project virtual environment automatically. The dependency-free security suites can also run with Node 24+ and the system Python.

Web type checks generate Next.js route declarations first, so they also work in a fresh checkout. Next.js owns `next-env.d.ts`; generated declarations are ignored by Git and formatting checks.

Build the web application before running Playwright. Browser tests start an isolated production server on port 3100 and do not reuse a development server. Playwright can use an installed Chromium browser by setting `PLAYWRIGHT_CHANNEL=msedge` or `chrome`. The default remains Playwright Chromium. See the [screen guide](docs/design/mvp-screen-guide.md) for route interactions and captured design references.

## Verification status

The student dashboard passed web TypeScript, ESLint, formatting, **107 frontend/gateway tests** and the frontend production build. The full browser run passed **82 of 86 desktop/mobile cases**; all four affected cases passed after corrections in a targeted rerun. Twenty design references were captured. See [student dashboard verification](docs/testing/student-dashboard-verification.md) for evidence and scope. This frontend-only phase does not verify or deploy backend, authentication, database or AI services.

The earlier standalone [frontend preview](docs/design/frontend-preview.md) passed **99 frontend/gateway tests**, TypeScript, ESLint, formatting and frontend production builds. After the final conversation copy correction, its two workspace component tests and **30 desktop/mobile frontend and registration/recovery browser checks** passed. No backend, Supabase or AI service was required. See [preview verification](docs/testing/frontend-preview-verification.md) for that historical evidence and scope.

Dependency installation and locked resolution succeeded. **41 JavaScript tests, 19 Python tests, 18 dependency-free session/body tests and 6 desktop/mobile browser tests passed**. Strict type checks, lint and application builds passed, and a real NestJS-client-to-FastAPI probe verified internal authentication and the disabled-provider error path. Browser checks used installed Microsoft Edge.

The landing redesign additionally passed its production build, lint, web type checks, formatting and all **16 desktop/mobile browser tests**. See [landing redesign](docs/design/landing-redesign.md) for the design, interactions and sample-data disclosures.

The dedicated [login experience](docs/design/login-redesign.md) preserves the server authentication gateway, adds accessible input/submission states and enforces the remember-me cookie preference during session refresh. Google sign-in remains hidden until provider setup and verification are complete.

The [registration and recovery experience](docs/design/authentication-experience.md) adds four-step student signup, email verification, resend cooldowns and dedicated password recovery/reset states. Shared validation, private registration/consent relations and provider-confirmed recovery grants retain the existing session gateway. Verification passed **142 JavaScript tests**, **38 desktop/mobile browser checks**, TypeScript, ESLint, formatting and the production build; the seven registration component tests also passed after the final focus correction. Apply the forward registration migration and configure server-only `AUTH_FLOW_SECRET`, production `SITE_URL`, email confirmation, matching password requirements, exact callbacks and SMTP before enabling account creation. Full public policies and live integration verification remain prerequisites; see [authentication verification](docs/testing/authentication-verification.md).

Login verification passed web type checks, repository lint/formatting, its production build, **34** frontend/session-gateway tests and the full **24** desktop/mobile browser tests. Live Supabase login remains unverified without configured credentials and a test account.

Supabase registry image downloads failed, so migrations/RLS tests and container builds remain unverified. Complete live email confirmation/recovery and real-model evaluation require configured services. See [foundation verification](docs/testing/foundation-verification.md) for commands, evidence and limitations; [initial verification](docs/testing/initial-verification.md) preserves the earlier restricted-network baseline.

## Deployment and next work

Each app has an independent Dockerfile. Deploy the frontend and API behind HTTPS; keep the AI engine private with outbound provider access. Apply migrations through a controlled release process and keep server keys in the deployment secret manager. GitHub Actions prepares application and database checks; deployment requires environment-specific configuration.

Next priorities are database policy execution and container verification when image downloads are available, a configured Supabase development project, approved FUD catalogue data, complete email confirmation/recovery checks, a consented real-provider evaluation, and feedback from selected pilot students. See [the roadmap](docs/product/product-roadmap.md) and [deployment guide](docs/deployment/deployment-guide.md).

License: proprietary, all rights reserved; no open-source license is implied.
