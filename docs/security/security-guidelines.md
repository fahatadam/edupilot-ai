# Security guidelines

The default frontend preview uses fictional data and ephemeral local state. It creates no sessions, accounts, verified emails, recovery grants or real AI outputs. Assistant bubbles contain explicitly labelled authored examples; links are learning references, not retrieved citations. Sample opportunities are unverified fictional content. Auth/backend gateways and callback exchanges stop before contacting services even if credentials exist. Preview bypasses only the rendering gate for local examples; `NEXT_PUBLIC_APP_MODE=connected` restores all real session/verification checks described below. The mode is fixed at build time and must be rebuilt when changed. See [frontend preview](../design/frontend-preview.md).

## Identity and permissions

Supabase Auth owns passwords, recovery and email verification. Next.js stores sessions in HttpOnly cookies with SameSite=Lax and Secure in production. Session refresh occurs server-side. Mutating session/gateway requests require a matching Origin. Callback destinations reject backslashes and control characters before parsing and must resolve to the local origin. Authentication and gateway errors use structured correlation IDs and `Cache-Control: no-store`; provider exceptions are sanitized.

Login's remember-me choice is validated server-side and enforced in both Supabase cookie adapters, including refresh. The default is browser-session cookies; opt-in cookies have a 30-day lifetime renewed on refresh. An HttpOnly preference cookie contains only the persistence mode, never identity or credentials. Logout/revocation preserves cookie removal. Provider session expiry still controls authorization, and browser session restoration may retain session cookies: explicit logout remains necessary on shared devices. Login fails if its cookie write fails. See [login design](../design/login-redesign.md) for the behavior and OAuth prerequisites.

NestJS verifies ES256/RS256 signatures against the configured Supabase JWKS, checks issuer/audience/expiry/UUID subject and requires a trusted student role. User-editable metadata cannot grant institutional/admin permissions. Institutions have no private consultation endpoint or RLS exception.

Confirmed email is required by Next.js protected layouts/proxy/gateway, login results, and an independent matched-user check in NestJS after JWT verification. Recovery permission is never inferred from URL parameters or an ordinary authenticated session. A verified recovery OTP or Supabase PKCE `PASSWORD_RECOVERY` event establishes a server-encrypted, identity/token-bound grant lasting at most twenty minutes. Update requests recheck the provider user/session, validate both strong passwords, lock concurrent/consumed grants, clear temporary state and sign out through Supabase. See [registration/recovery](../design/authentication-experience.md).

The unique server-only `AUTH_FLOW_SECRET` encrypts temporary flow cookies with AES-256-GCM; cookies are HttpOnly, SameSite=Lax, Secure in production and expire. Passwords and signup drafts are never persisted in browser storage or application tables. Signup/resend/recovery email responses remain neutral about account existence and fail honestly on provider outages. Per-email process-local cooldown/hourly limits complement Supabase; share edge rate limits and reset locks before deploying replicas. Clearing cookies does not reset server email limits.

Normal PostgREST access uses the verified student JWT. Owner predicates accompany sensitive record operations, and RLS is an independent boundary. The elevated key is confined to trusted AI persistence; it must never be passed to the browser or AI engine.

## Student privacy

Academic profiles, interests, skills, learning records and AI conversations are private. Public portfolio access requires explicit per-item visibility. Student query caches are session-scoped and cleared on logout. Do not persist private content or access tokens in localStorage.

Logs include operational event, correlation ID, method, status and duration only. Never log request bodies, prompts, responses, academic records, authorization headers, cookies, passwords or provider keys. Error responses must remain sanitized.

Next.js development request logging is disabled to keep callback token hashes and authorization codes out of request URLs in logs. The AI privacy test captures real operational log records and renders them through the production JSON formatter.

Before the pilot, approve consent, retention, access/deletion handling and model-provider data controls for the actual deployment. Institutional analytics must use approved aggregate/cohort access with documented privacy controls.

## Internal AI boundary

The browser does not call privileged AI endpoints. NestJS sends a server-derived student ID/context with an internal bearer secret. Rotate that secret through the deployment secret manager and use private networking/TLS. Reject unknown agents, extra fields, oversized history and invalid provider outputs. Do not convert provider errors into model-looking text.

Student text and future uploaded documents are untrusted. They cannot grant tool permissions, change system authority or access other students' context. Never invent citations or verified opportunities. Prompt instructions alone do not prove safety; evaluate grounding, injection resistance and ownership at retrieval/tool boundaries.

## Uploads and execution

Connected uploads remain disabled. The frontend demonstration shows document filenames only and never reads or uploads their contents. Profile/project image previews use local blob URLs with a PNG/JPEG/WebP and 2 MB client limit; these are revoked on reset/unmount and never stored remotely. These UI checks are not a server upload security boundary. The existing private storage bucket enforces a 10 MB limit and permitted PDF/TXT/CSV types, with owner-folder read rules. Before enabling uploads, add server-side extension/MIME/signature checks, malware scanning, page/row limits, safe bounded extraction and short-lived signed access URLs. A client-side MIME check is not sufficient and no uploaded file may be executed.

Future Coding Studio execution must run outside the main backend and AI engine in an isolated sandbox with CPU/memory/time/network limits. Keep opportunity sources traceable to official listings and validate eligibility/deadlines before publication.

## Deployment controls

Use HTTPS for public origins; configure exact CORS and trusted proxy settings. Keep AI/internal service endpoints unexposed. Supabase service-role credentials bypass RLS and therefore require strict server-only access. Limit API/model requests per student, use a shared limiter before multi-replica deployment, and monitor errors without collecting student content.

Use secret scanning, dependency vulnerability review, controlled migrations, backups and restore testing as part of a real release. Do not commit env files, logs, local exports or real credentials.
