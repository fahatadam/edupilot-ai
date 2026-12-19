# Security Guide — EduPilot AI Intelligence Service

This guide covers developer security practices for `apps/intelligence/`. For the full platform security architecture, see [docs/security/intelligence-service-security.md](../../docs/security/intelligence-service-security.md) and [docs/security/security-guidelines.md](../../docs/security/security-guidelines.md).

## Local Environment Setup

1. Copy `.env.example` to `.env` inside `apps/intelligence/`:
   ```sh
   cp apps/intelligence/.env.example apps/intelligence/.env
   ```
2. Generate a unique random internal secret (minimum 32 characters):
   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Set the exact same `AI_ENGINE_SHARED_SECRET` in both `apps/intelligence/.env` and `apps/backend/.env`.
4. Leave `MODEL_PROVIDER=disabled` unless you have explicitly configured a real provider key and model. Example placeholders and whitespace-only values are deliberately rejected.

## Files That Must Never Be Committed

- `.env`, `.env.local`, `.env.production`, or any `.env.*` file (only `.env.example` is tracked)
- Private keys and certificates (`*.pem`, `*.key`, `*.p12`, `*.pfx`)
- Local secret directories (`secrets/`)
- Real API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`), bearer tokens, `AI_ENGINE_SHARED_SECRET`, or any Supabase credentials
- Real student prompts, profiles, or uploaded academic materials

## Internal Authentication Expectations

- FastAPI accepts **no** direct browser traffic. CORS is deliberately disabled.
- Every protected endpoint (`POST /v1/agents/respond`, `GET /ready`) requires `Authorization: Bearer <AI_ENGINE_SHARED_SECRET>`.
- Tokens are verified using constant-time comparison (`secrets.compare_digest`).
- Missing or invalid credentials return `401 UNAUTHORIZED`; unconfigured/placeholder secrets fail closed with `503 SERVICE_UNAVAILABLE`.
- Do **not** add Supabase database credentials or browser-based student authentication to this service. NestJS owns student identity, authorization, and RLS data access.

## Reporting a Suspected Secret Exposure

1. **Do not** paste the exposed secret into issues, PR descriptions, chat messages, or logs.
2. Notify the repository owner immediately with the file path, commit SHA, and secret type (not its value).
3. Treat any secret that reached Git history, CI logs, or a shared channel as **compromised** — deleting the file in a new commit is not sufficient.

## Rotating Compromised Credentials

1. Generate a new credential in the secret manager / provider console (`AI_ENGINE_SHARED_SECRET`, `OPENAI_API_KEY`, or future `GEMINI_API_KEY`).
2. Update the runtime configuration in the deployment secret manager for **all** affected services (for `AI_ENGINE_SHARED_SECRET`, update both NestJS and FastAPI together).
3. Restart/redeploy services so cached settings reload cleanly.
4. Revoke the old credential at the provider immediately after the new secret is active.
5. Audit recent access logs for anomalous requests (using correlation IDs and status codes only).
