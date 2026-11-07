# Foundation verification — 7 November 2026

This records local checks against the student MVP foundation. It supersedes the installation limitations in [initial verification](initial-verification.md), which remains a historical record. Local verification does not imply production readiness or a successful hosted CI run.

## Environment and dependency resolution

- Windows PowerShell, Node.js 26.2.0, pnpm 10.32.1 and Python 3.13.7. Deployment guidance recommends Node 24 LTS.
- JavaScript dependencies installed successfully after approved network access. `pnpm-lock.yaml` records exact resolution, and a frozen offline install succeeded.
- Python runtime/development dependencies installed in `apps/ai-engine/.venv`. The cross-platform `uv.lock` records resolution for the documented Python range.
- Required tooling is installed; subsequent registry/container downloads still encounter network failures. No real credentials or external application resources were provisioned.

## Executed checks

| Check                                            | Result                          | What it establishes                                                                                                                                                               |
| ------------------------------------------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`                                      | 41 tests passed across 12 files | Shared input/output validation, API transport, frontend components/forms, auth gateway failures, NestJS health/auth/JWT verification, AI ownership and the internal HTTP contract |
| `pnpm test:ai`                                   | 19 tests passed                 | FastAPI health, internal credentials, bounded/invalid input, disabled provider, sanitized failures and actual operational-log privacy                                             |
| `pnpm test:foundation`                           | 18 tests passed                 | Local-only callback redirects, mutation origins and streamed JSON byte limits                                                                                                     |
| `pnpm test:ai-core`                              | 6 tests passed                  | Dependency-free internal token comparison; these six also belong to the 19-test Python suite                                                                                      |
| `pnpm test:bridge`                               | Passed                          | Real NestJS AI client to a real FastAPI process: missing credentials rejected with 401; disabled provider returns 503                                                             |
| `pnpm lint`                                      | Passed                          | Repository JavaScript/TypeScript lint                                                                                                                                             |
| `pnpm typecheck`                                 | Passed, 13 tasks                | Strict workspace TypeScript checks and Python mypy for 30 application files                                                                                                       |
| Python Ruff lint/format                          | Passed                          | `ruff check app tests` and `ruff format --check app tests`                                                                                                                        |
| `pnpm format:check`                              | Passed                          | Repository formatting; generated Next.js declarations are excluded                                                                                                                |
| `pnpm build`                                     | Passed                          | Shared packages, fresh NestJS output, production Next.js output and Python syntax compilation                                                                                     |
| `pnpm test:e2e` with `PLAYWRIGHT_CHANNEL=msedge` | 6 tests passed                  | Desktop/mobile public routes, account entry points and protected-route redirects using installed Microsoft Edge                                                                   |
| `pnpm verify:foundation`                         | Passed                          | Static structure check: 10 workspace manifests, 33 Python files and 15 MVP entities; this is not a database runtime test                                                          |
| Design capture script                            | 10 screenshots exported         | Desktop/mobile landing, login, registration, recovery and reset screens from a local production Next.js server                                                                    |

The latest full JavaScript run includes the two recovery-failure/privacy cases added after the earlier 39-test run. AI-generation fixtures are confined to tests; no successful real-model response was fabricated or reported. FastAPI's installed Starlette TestClient emits an upstream deprecation warning about its HTTP transport; the Python tests still pass.

## Attempted checks and unresolved work

- Docker Desktop started successfully and daemon 29.6.1 responded. Supabase CLI 3.0.0 runs, but local Supabase startup failed after TLS timeouts and truncated image downloads from Docker Hub, ECR and GHCR.
- **Supabase migrations and the 16-assertion pgTAP/RLS suite have not run.** Static migration inspection is not proof of isolation or database compatibility.
- **Docker image builds and Compose runtime behavior remain unverified.** Application builds on the host do not establish container correctness.
- Playwright's bundled Chromium download repeatedly failed with `ECONNRESET`. Browser checks succeeded with installed Edge instead.
- Supabase-backed end-to-end signup, email verification, password recovery, profile persistence, enrolment, portfolio visibility and conversation persistence need a configured development database and test accounts. Unit tests and route checks do not replace those journeys.
- No real provider key was supplied. Model generation, quality, grounding, injection resistance, provider limits/cost and deployment-specific data controls remain unevaluated.
- Authenticated screenshots, manual screen-reader/zoom/contrast review, concurrency/performance checks, restore testing, deployment and hosted GitHub Actions execution remain pre-pilot work.

Official OpenAI documentation was fetched on this date to verify the Responses API pattern and the distinction between application state and abuse-monitoring retention; see [AI architecture](../architecture/ai-architecture.md). No provider request was made.

## Reproduce the checks

Install the locked dependencies as documented in the [README](../../README.md), then run the quality/build commands there. For Python checks from `apps/ai-engine`, use:

```sh
uv run --frozen --extra dev ruff check app tests
uv run --frozen --extra dev ruff format --check app tests
uv run --frozen --extra dev mypy app
```

On PowerShell, an installed Edge browser can run the browser suite without downloading bundled Chromium:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
pnpm.cmd test:e2e
```

Use `pnpm test:bridge` for the real internal-service probe. Once registry downloads work, start Supabase, reset only a disposable development database, and run `supabase test db`; record actual results here before describing database policies or container deployment as verified.
