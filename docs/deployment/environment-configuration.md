# Environment configuration

No real secrets belong in this repository. Each app loads its own env file: web .env.local, backend .env, AI engine .env. Root .env is only for Docker Compose. Descriptive placeholders in examples must be replaced with values from your own environment.

## Web

| Variable                      | Requirement / visibility                                                                                                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NEXT_PUBLIC_APP_MODE          | Public build-time mode: `preview` (default, no service calls) or explicitly `connected`; restart/rebuild to change. No service settings are required for the frontend preview                       |
| NEXT_PUBLIC_SUPABASE_URL      | Public project URL; required for account access                                                                                                                                                     |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Public anon project key; required for account access; RLS must be active                                                                                                                            |
| NEXT_PUBLIC_API_URL           | /api/backend, the same-origin session gateway                                                                                                                                                       |
| API_INTERNAL_URL              | Server-only NestJS origin; default http://localhost:4000                                                                                                                                            |
| SITE_URL                      | Exact public web origin for callbacks/Origin validation; required in production for signup/recovery. Use HTTPS outside loopback development; paths, credentials, queries and fragments are rejected |
| AUTH_FLOW_SECRET              | Server-only unique random secret, at least 32 characters; required for signup, verification requests and recovery; example placeholders are rejected                                                |
| SUPABASE_SERVER_URL           | Optional server-reachable URL for the same project when using local Docker                                                                                                                          |

All service settings in the table apply to connected mode. Credentials do not activate integrations while mode is preview. Next.js pins the same mode into browser and server output, and Turbo includes env files in build inputs. See [frontend preview](../design/frontend-preview.md) for frontend-only commands and local-state behaviour.

Do not expose server/service-role/model keys with NEXT_PUBLIC names. Connected session cookies are HttpOnly and never deliberately stored in browser JavaScript.

## Backend

| Variable                  | Requirement                                                        |
| ------------------------- | ------------------------------------------------------------------ |
| NODE_ENV                  | development/test/production, default development                   |
| PORT                      | Listening port, default 4000                                       |
| WEB_ORIGIN                | Exact permitted public frontend origin; production HTTPS           |
| LOG_LEVEL                 | debug/info/warn/error, default info                                |
| SUPABASE_URL              | Server-reachable Supabase base URL; required with anon key         |
| SUPABASE_ANON_KEY         | Public project key used with independently verified student tokens |
| SUPABASE_JWT_ISSUER       | Optional explicit trusted issuer when internal/base URLs differ    |
| SUPABASE_SERVICE_ROLE_KEY | Server-only; required for trusted AI conversation persistence      |
| AI_ENGINE_URL             | Private FastAPI origin; required for AI generation                 |
| AI_ENGINE_SHARED_SECRET   | Server-only random secret, at least 32 characters; match engine    |
| AI_TIMEOUT_MS             | 1000–60000, default 55000                                          |

The backend can start without integrations in development so health is usable. Protected operations fail clearly when not configured. Production startup requires Auth/storage/internal configuration. Production Web/Supabase public origins must use HTTPS.

JWKS are fetched from SUPABASE_URL/auth/v1/.well-known/jwks.json. Issuer defaults to SUPABASE_URL/auth/v1 unless explicitly configured. Local Supabase may issue a token using a different loopback URL than Docker's internal host; set the issuer to the actual trusted Auth issuer rather than weakening verification.

## AI engine

| Variable                    | Requirement                                                                      |
| --------------------------- | -------------------------------------------------------------------------------- |
| APP_ENV                     | development/test/production, default development                                 |
| PORT                        | Default engine port setting 8000; CLI/container launch must use the same port    |
| LOG_LEVEL                   | DEBUG/INFO/WARNING/ERROR                                                         |
| LOG_FORMAT                  | json/text (must be json in staging and production)                               |
| USAGE_TRACKING_ENABLED      | true/false, default true; disables recording, metrics, and usage logs when false |
| USAGE_IN_MEMORY_MAX_RECORDS | 1-1000000, default 10000; bounded local in-memory usage buffer                   |
| MODEL_PRICING_JSON          | Operator-supplied provider-verified pricing JSON; empty means cost unavailable   |
| AI_ENGINE_SHARED_SECRET     | Server-only matching secret; mandatory in production                             |
| MODEL_PROVIDER              | disabled (default), openai, or gemini                                            |
| OPENAI_API_KEY              | Private provider credential, required only for openai                            |
| OPENAI_MODEL                | Explicit model selection, required only for openai                               |
| GEMINI_API_KEY              | Private provider credential, required only for gemini                            |
| GEMINI_MODEL                | Explicit model selection, required only for gemini                               |
| MODEL_TIMEOUT_SECONDS       | 1–50, default 45                                                                 |

The AI engine deliberately has no Supabase credential because NestJS supplies approved scoped context. Missing provider configuration returns PROVIDER_NOT_CONFIGURED; no successful model response is fabricated. Model pricing is never hardcoded: `MODEL_PRICING_JSON` must contain operator-verified rates before cost estimates become available, and calculated costs are local estimates rather than provider invoices. See [AI usage and cost monitoring](../ai/usage-cost-monitoring.md).

## Root / Compose

Root example variables configure Supabase internal/public URLs, anon and elevated keys, expected JWT issuer, the web origin, internal shared secret and optional provider settings. Their values are forwarded only to the applications that need them. Production secrets belong in a secret manager, not Compose files committed to Git.

Use one Supabase project per environment, unique internal credentials per environment, and separate deployment identities for migrations. Confirm callback/email URLs against the actual public SITE_URL.

Compose forwards `AUTH_FLOW_SECRET` only to the web runtime. It is not a build argument and must not appear in browser JavaScript. See [registration/recovery configuration](deployment-guide.md#auth-configuration) for email templates, exact redirects, the forward profile migration and provider password settings.
