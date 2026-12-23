# Intelligence Service Security Architecture (`apps/intelligence`)

> **Status:** Active Foundation (Zero Real Credentials Committed)
> **Related Documents:**
> [Developer SECURITY.md](../../apps/intelligence/SECURITY.md) ·
> [Service README](../../apps/intelligence/README.md) ·
> [Security Guidelines](./security-guidelines.md) ·
> [Intelligence Service Structure](../architecture/intelligence-service-structure.md) ·
> [Environment Configuration](../deployment/environment-configuration.md)

---

## 1. Security Architecture Overview

The EduPilot AI Intelligence Service (`apps/intelligence`) is a **private, internal Python/FastAPI service**. It sits behind the NestJS backend security boundary and never communicates directly with browsers or Supabase PostgreSQL.

```text
Student Browser
   │  (Same-origin HTTPS + HttpOnly cookies)
   ▼
Next.js Session Gateway
   │  (Server-side verified Supabase JWT + X-Request-Id)
   ▼
NestJS Backend API  ◄── Primary auth, authorization & RLS boundary
   │  (Private network + TLS + Bearer AI_ENGINE_SHARED_SECRET)
   ▼
FastAPI Intelligence Service  ◄── Internal auth, schema & AI safety boundary
   │  (Outbound HTTPS + vendor key; no studentId in prompts)
   ▼
External AI Provider (OpenAI optional / Gemini planned)
```

---

## 2. Environment Variable Management

Configuration is centralized in `apps/intelligence/app/core/config.py` using **Pydantic Settings** (`Settings`, validated at startup and cached via `get_settings()`). No other module reads raw environment variables directly.

| Variable                      | Required                             | Default                            | Secret  | Purpose                                                                            |
| :---------------------------- | :----------------------------------- | :--------------------------------- | :-----: | :--------------------------------------------------------------------------------- |
| `APP_NAME`                    | No                                   | `EduPilot AI Intelligence Service` |   No    | FastAPI OpenAPI application title                                                  |
| `APP_VERSION`                 | No                                   | `0.1.0`                            |   No    | Service version metadata                                                           |
| `APP_ENV`                     | No                                   | `development`                      |   No    | `development \| test \| staging \| production`                                     |
| `APP_DEBUG`                   | No                                   | `false`                            |   No    | Debug flag (rejected if `true` in `staging`/`production`)                          |
| `HOST`                        | No                                   | `127.0.0.1`                        |   No    | Local bind host (containers explicitly pass `0.0.0.0`)                             |
| `PORT`                        | No                                   | `8000`                             |   No    | HTTP listen port (`1..65535`)                                                      |
| `API_DOCS_ENABLED`            | No                                   | `None` (env-based default)         |   No    | Overrides Swagger/OpenAPI visibility (`true` in dev/test, `false` in staging/prod) |
| `AI_ENGINE_SHARED_SECRET`     | **Yes** (`staging`/`production`)     | `None`                             | **Yes** | Shared Bearer secret matching NestJS (`≥32` chars, placeholder rejected)           |
| `MODEL_PROVIDER`              | No                                   | `disabled`                         |   No    | `disabled \| openai \| gemini` (`gemini` is currently a placeholder)               |
| `OPENAI_API_KEY`              | Only if `MODEL_PROVIDER=openai`      | `None`                             | **Yes** | Optional OpenAI API key (whitespace/placeholder rejected)                          |
| `OPENAI_MODEL`                | Only if `MODEL_PROVIDER=openai`      | `None`                             |   No    | Explicitly pinned OpenAI model ID                                                  |
| `GEMINI_API_KEY`              | Reserved (future Gemini adapter)     | `None`                             | **Yes** | Optional at startup; not used yet                                                  |
| `GEMINI_MODEL`                | Reserved (future Gemini adapter)     | `None`                             |   No    | Reserved explicit Gemini model ID                                                  |
| `MODEL_TIMEOUT_SECONDS`       | No                                   | `45`                               |   No    | Outbound provider timeout (`1..50`, below NestJS `55s`)                            |
| `LOG_LEVEL`                   | No                                   | `INFO`                             |   No    | `DEBUG \| INFO \| WARNING \| ERROR`                                                |
| `LOG_FORMAT`                  | No                                   | `json`                             |   No    | `json \| text` (must be `json` in `staging`/`production`)                          |
| `USAGE_TRACKING_ENABLED`      | No                                   | `true`                             |   No    | Enables centralized usage, cost, metrics, and safe usage-log recording             |
| `USAGE_IN_MEMORY_MAX_RECORDS` | No                                   | `10000`                            |   No    | Bounded local in-memory usage record buffer (`1..1000000`)                         |
| `MODEL_PRICING_JSON`          | No                                   | `[]`                               |   No    | Operator-supplied verified pricing definitions; empty means cost is unavailable    |
| `MAX_REQUEST_BYTES`           | No                                   | `1000000`                          |   No    | Streamed request body size ceiling (`1024..10000000`)                              |
| `ALLOWED_HOSTS`               | Recommended (`staging`/`production`) | `""` (disabled)                    |   No    | Comma-separated `TrustedHostMiddleware` allowlist                                  |

Validation errors report **only field names** (never invalid values) so secret mistakes cannot leak into startup logs.

---

## 3. Environment Separation

### Development (`APP_ENV=development`)

- Reads local `apps/intelligence/.env` if present (never committed).
- Defaults to `HOST=127.0.0.1`, `LOG_FORMAT=json` (supports `text`), `expose_docs=true`.
- `MODEL_PROVIDER=disabled` starts cleanly with `/health` returning `200 OK` and `/v1/agents/respond` returning `503 PROVIDER_NOT_CONFIGURED`.

### Testing (`APP_ENV=test`)

- Uses isolated `Settings(_env_file=None, ...)` via `create_app(settings_override)`.
- Uses fake test credentials only; never requires production secrets or live provider network calls.
- `test-ai-core.py` exercises `app/core/tokens.py` under bare Python without third-party packages.

### Staging & Production (`APP_ENV=staging | production`)

- `AI_ENGINE_SHARED_SECRET` is **mandatory** (≥32 non-whitespace chars, placeholder rejected).
- `APP_DEBUG=true` is **rejected** at startup.
- `LOG_FORMAT` **must** be `json`.
- Swagger (`/docs`) and `/openapi.json` default to **disabled** (`404`).
- Inject all secrets exclusively via deployment secret manager — never commit `.env.production` or bake secrets into Docker images.
- Configure `ALLOWED_HOSTS` to exact internal service hostnames (e.g., `ai-engine,intelligence.internal`).

---

## 4. Secret Management & Git Protection

- All secret fields in `Settings` use `pydantic.SecretStr` — `repr()`, `str()`, and `safe_summary()` never reveal raw values.
- Both root `.gitignore` and `apps/intelligence/.gitignore` exclude `.env`, `.env.*` (negating `!.env.example`), `*.pem`, `*.key`, `*.p12`, `*.pfx`, and `secrets/`.
- Automated tests (`tests/unit/test_secret_protection.py`) verify ignore rules, scan `app/` for embedded key patterns, and confirm secret masking.
- Never commit API keys, bearer tokens, Supabase service-role keys, database passwords, or student PII. Enable GitHub secret scanning and push protection on the repository.
- If a real secret is ever committed, rotate it immediately and revoke the exposed key — deleting it in a subsequent commit does not erase Git history.

---

## 5. Internal NestJS-to-FastAPI Authentication

- Preserves the existing shared-bearer contract: `Authorization: Bearer <AI_ENGINE_SHARED_SECRET>`.
- Verified in `app/core/security.py` (`verify_backend`) using constant-time `secrets.compare_digest` (`app/core/tokens.py`).
- Exact failure behavior:
  - Missing header, non-`Bearer` scheme, empty/whitespace token, oversized token (`>1024` chars), or wrong secret → **`401 UNAUTHORIZED`**.
  - Unconfigured or placeholder server secret → **`503 SERVICE_UNAVAILABLE`** (fail closed).
  - Valid token → proceeds to Pydantic validation (`422`) and provider resolution (`503` if unconfigured).
- Authentication tokens are never echoed in error responses or logs.
- **Transport requirement:** In staging/production, a shared secret alone is insufficient — traffic between NestJS and FastAPI must traverse a private network encrypted with TLS (or mTLS).

---

## 6. Authentication vs. Authorization Boundaries

| Responsibility                                                                | Owner                   |
| :---------------------------------------------------------------------------- | :---------------------- |
| Student login, JWT issuance (`RS256`/`ES256`), email confirmation             | Supabase Auth           |
| Student JWT verification, role check, conversation ownership, quotas          | **NestJS**              |
| Database row isolation (RLS) & atomic AI turn writes (`append_ai_turn`)       | **Supabase PostgreSQL** |
| Internal caller authenticity, schema enforcement, prompt envelope, LLM safety | **FastAPI**             |

FastAPI never trusts a `studentId` as proof of authorization on its own and holds **no** Supabase database or service-role credentials.

---

## 7. Logging & Sensitive Information Protection

- `JsonFormatter` and `TextFormatter` emit **allowlisted operational fields only**: HTTP fields (`request_id`, `method`, `status`, `duration_ms`) plus approved AI usage metadata (`record_id`, provider, model, feature, `application_module`, operation, outcome, latency/TTFT, token counts, estimated costs, pricing version, error category, retry/attempt, streaming/tool status, workflow/cycle, environment, timestamp). The serialized field is `application_module` to avoid colliding with Python's built-in `LogRecord.module`.
- `sanitize_log_event()` redacts accidental bearer/Authorization/Basic credentials, common API-key patterns, and secret assignments. Non-primitive log values and non-finite numbers are filtered.
- `SafeLogger` drops non-allowlisted fields and emits only `llm_usage` or generic `usage_tracking_failed` events for observability; provider exception details are never included.
- External loggers (`httpx`, `httpcore`, `openai`, `google`, `google_genai`, `urllib3`) are pinned to `WARNING` even when `LOG_LEVEL=DEBUG`.
- Prompts, student messages, generated responses, student context, uploaded documents, tool arguments, student identifiers, raw provider payloads, authorization headers, and API keys are **never** included in usage records or ordinary logs.
- Usage data is operational metadata only. The Intelligence Service writes local bounded records (no student database credentials); any future persistent sink must enforce least-privilege reads, service-path writes, deduplication, retention, and access restrictions. Per-student attribution is not implemented.
- Unhandled exceptions emit a generic `500 INTERNAL_ERROR` JSON response without stack traces.

---

## 8. Request Protection & Security Headers

- **No CORS:** Deliberately omitted because FastAPI is strictly internal (no browser origin should ever call it).
- **Trusted Hosts:** Optional `TrustedHostMiddleware` activated via `ALLOWED_HOSTS`.
- **Streamed Body Limit:** `PayloadLimitMiddleware` caps raw streamed bytes (`MAX_REQUEST_BYTES`, default `1,000,000`) with or without `Content-Length`, returning `413 PAYLOAD_TOO_LARGE` while preserving valid `X-Request-Id`.
- **Security Headers** (applied to normal, error, and `413` responses):
  - `X-Content-Type-Options: nosniff`
  - `Cache-Control: no-store`
  - `Referrer-Policy: no-referrer`
  - `X-Frame-Options: DENY`
  - `X-Request-Id: <validated-or-generated-uuid>`
- **Strict Validation:** All schemas inherit `StrictModel` (`extra="forbid"`, trimmed strings, `system` history role forbidden).

---

## 9. Key Rotation Expectations

- Rotate `AI_ENGINE_SHARED_SECRET` on a planned schedule (e.g., quarterly) and immediately upon staff offboarding or suspected exposure.
- During planned rotation, coordinate simultaneous deployment updates for NestJS and FastAPI (or introduce dual-secret verification only when zero-downtime overlap becomes necessary).
- Rotate provider keys (`OPENAI_API_KEY`, future `GEMINI_API_KEY`) directly through the vendor console and secret manager, then restart the service.

---

## 10. Known Risks & Future Improvements

| Risk / Item               | Current State                           | Future Improvement                                                                                            |
| :------------------------ | :-------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| Long-lived shared secret  | Single static `AI_ENGINE_SHARED_SECRET` | Upgrade to short-lived signed service tokens (JWT/OIDC), key IDs (`kid`) for zero-downtime rotation, or mTLS. |
| Placeholder check parity  | Rejected in FastAPI (`config.py`)       | Mirror placeholder-secret rejection in NestJS `apps/backend/src/config/environment.ts`.                       |
| Local Docker transport    | Plain HTTP on local bridge network      | Enforce private VPC TLS/mTLS in staging/production.                                                           |
| Provider data retention   | `OpenAIProvider` uses `store=False`     | Review vendor retention/zero-training policies for both OpenAI and Gemini before pilot student traffic.       |
| Per-service rate limiting | Enforced in NestJS (process-local)      | Move NestJS throttling to shared Redis before multi-replica scaling.                                          |
| External timeout status   | `APITimeoutError` maps to `502`         | Distinguish upstream provider timeout (`504`) consistently between FastAPI and NestJS.                        |
