# Deployment guide

The frontend, NestJS API and FastAPI engine have independent Dockerfiles. The monorepo supplies shared build inputs; runtime images deploy independently. This foundation does not publish a site, create a GitHub remote or provision cloud infrastructure automatically.

## Local development

Install dependencies, copy env examples, start Docker Desktop, then run Supabase CLI start/reset. Replace the clearly labelled pilot catalogue with approved data when available.

Run all apps with `pnpm dev`; its Python launcher selects the project virtual environment automatically. Alternatively, use Docker Compose alongside the external Supabase CLI. Compose publishes web/API ports only; the AI engine is reachable inside the application network and can make outbound model requests.

For local Docker, server Supabase URLs use host.docker.internal while browser email/callback URLs use localhost. Configure SUPABASE_JWT_ISSUER to the trusted issuer in actual local tokens. Do not change signature/issuer verification to bypass a local URL mismatch.

## Auth configuration

Enable email confirmation and the registration password policy in Supabase: minimum length 8 plus `lower_upper_letters_digits_symbols`. The gateway independently enforces all five rules and a 128-character maximum. Configure the site's real URL and callback allowlist. Use ES256 or RS256 signing keys and validate JWKS rotation with the backend.

Configure a unique, random server-only `AUTH_FLOW_SECRET` of at least 32 characters for the web service. It encrypts temporary verification/recovery cookies and binds short-lived reset permission to a verified session. The example placeholder is deliberately rejected. Supply it at runtime (Compose forwards the root variable); never use a `NEXT_PUBLIC_` prefix. Rotation invalidates temporary flow cookies. Login remains separately available with the existing Supabase settings; signup/recovery fail honestly without flow protection.

Apply migration `202611080001_registration_profiles.sql` before deploying the new registration form. It stores private academic/contact data and versioned consent, consumes one-time signup metadata, and rejects malformed registrations atomically. Approve full public policies and retention/access/deletion details before opening the public pilot; the UI currently names its disclosures as preliminary.

For server-side signup/recovery across browsers/devices, configure Supabase email templates to link to:

- signup: SITE_URL/auth/callback?token_hash={{ .TokenHash }}&type=signup
- recovery: SITE_URL/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password

Replace SITE_URL with the actual public origin in the template. The callback also supports PKCE code exchange where its verifier cookie is present. Redirect destinations are local-only. Configure production SMTP and delivery/recovery behavior before inviting students.

The local allowlist includes `/auth/callback`, `/auth/callback?type=signup`, and `/auth/callback?type=recovery&next=/reset-password`. Add their exact production-origin equivalents. Recovery OTPs support another browser/device; PKCE depends on the initiating browser’s verifier cookie. Normal sign-in callbacks cannot become recovery sessions by changing `type` or `next`. Reset permission lasts at most twenty minutes and requires the current verified token. Used/expired links should be tested against the provider, not only fixtures.

Email throttling and reset-update locks are currently process-local in Next.js, alongside provider protection. Share these controls before multi-instance deployment; do not use forwarded IP headers as trusted identity without a configured trusted proxy. NestJS additionally checks email confirmation with Supabase after independently verifying the JWT; account-provider outages fail closed.

## Build and release

1. Install the committed resolution files with `pnpm install --frozen-lockfile` and `uv sync --frozen --extra dev --project apps/intelligence`. Update dependency locks through an explicit, reviewed maintenance change.
2. Format the code and run strict type/lint/unit/integration/browser/database checks.
3. Apply migrations to a staging Supabase project using a controlled deployment identity.
4. Validate student A/student B/institution/anonymous access and email recovery.
5. Build each Docker image, inject its required configuration and run health checks.
6. Deploy Next.js and NestJS behind HTTPS with exact origins and a private engine network.
7. Configure a real provider/model, consent policy and provider evaluations before enabling AI for students.
8. Verify backups/restore, service limits, monitoring and rollback procedures.

Next.js public configuration is embedded at build time; rebuild the image when public project settings change. Server keys are supplied only at runtime. Swagger is disabled in production.

The initial process-local rate limiter must be replaced/shared before deploying multiple API replicas. Add durable jobs when implementing document ingestion/notifications. Keep engines off the public ingress and allow outbound provider access.

Do not apply destructive production resets. New migrations must be forward-compatible; deploy database changes before code that requires them and document data backfills/rollback limits.

## Validation limits

Dockerfiles and Compose are deployment foundations, not evidence of successful image builds. Dependency installation, application builds, runtime health tests, the real FastAPI bridge and public desktop/mobile browser flows have been verified. Supabase image pulls failed with registry TLS timeouts and truncated downloads, so database policy execution and container builds remain unverified. Complete live email confirmation/recovery and real-provider evaluation after configuring a development environment. See [foundation verification](../testing/foundation-verification.md).
