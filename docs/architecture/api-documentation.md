# API documentation

The API uses URI versioning under `/v1`. Swagger is available at `/docs` in non-production environments. Student endpoints require a Supabase bearer access token independently verified by NestJS.

The browser calls the same paths through `/api/backend` on Next.js. The gateway retrieves and verifies the cookie session, forwards the token server-side, allowlists endpoint paths and enforces matching origins for mutations.

| Method | Path                                        | Purpose                                                |
| ------ | ------------------------------------------- | ------------------------------------------------------ |
| GET    | /v1/health                                  | Operational status only; public                        |
| GET    | /v1/students/me                             | Private profile                                        |
| PATCH  | /v1/students/me                             | Save profile fields                                    |
| PATCH  | /v1/students/me/onboarding                  | Save required academic details and complete onboarding |
| GET    | /v1/students/me/dashboard                   | Student record counts and profile                      |
| GET    | /v1/catalogue                               | Universities and programmes                            |
| GET    | /v1/academy/courses                         | Published course catalogue                             |
| POST   | /v1/academy/courses/:id/enroll              | Idempotent course enrolment                            |
| GET    | /v1/portfolio                               | Your portfolio records                                 |
| POST   | /v1/portfolio                               | Create a portfolio item                                |
| DELETE | /v1/portfolio/:id                           | Delete your item                                       |
| GET    | /v1/ai/conversations?agent=edututor\|mentor | Your agent conversations                               |
| GET    | /v1/ai/conversations/:id/messages           | Your conversation messages                             |
| POST   | /v1/ai/messages                             | Request real model guidance                            |

Profile input: `full_name`, nullable `university_id`, `programme_id`, `study_level`, `career_goal`. Onboarding requires university, programme and study level. Unknown fields are rejected.

Portfolio input: `title` (3–120 chars), `description` (10–3000), nullable HTTP(S) `project_url`, `visibility` (`private` or `public`).

AI input: `{agent,message,conversationId?}`. Message length is 1–8000 characters. Student IDs supplied by the browser are rejected. Agent and conversation ownership must match. A successful response is `{conversationId,message:{id,role,content,created_at}}`; failed generation does not produce a fabricated assistant row.

Errors use:

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Sign in to continue.",
    "requestId": "correlation-id"
  }
}
```

Important statuses: 400 invalid input; 401 invalid session; 403 student role required; 404 unavailable/not-owned record; 413 oversized request; 429 quota exceeded; 502 invalid/unreachable upstream; 503 unconfigured provider/storage; 504 model timeout.

Gateway and backend bodies are bounded to 40,000 bytes, allowing the 8,000-character message limit in UTF-8. The private engine accepts at most 1,000,000 bytes for bounded conversation history. Query strings and route UUIDs are validated. Course catalogue and conversation listing currently use bounded responses; larger catalogues require cursor pagination. The typed client validates successful responses against shared Zod contracts and rejects malformed upstream data with a sanitized `INVALID_RESPONSE` error.

Authentication routes are separate server endpoints under `/api/auth/{register,login,logout,forgot-password,reset-password,resend-verification,clear-verification,clear-recovery}`. They use bounded, same-origin POST requests and server-side Supabase Auth. Email callbacks use `/auth/callback`; `/verify-email` renders pending/provider-confirmed states. Notice parameters never prove verification or recovery permission, and password-reset requests avoid email enumeration.

Registration accepts the shared four-step `registerSchema`: personal/academic fields, optional empty interests/goals/preferences and mandatory terms/privacy booleans. Only email/password are Auth credentials; projected non-credential details are consumed by the private bootstrap migration. Success returns a neutral message, `/verify-email` and `retryAfterSeconds`; it does not return tokens or imply verification. Repeated submissions for the current pending email are idempotent. Resend/recovery actions accept `{email}`, use provider results and return neutral messages plus cooldowns. Rate-limited responses include `Retry-After`; provider outages remain errors. Clear actions accept `{}` and remove only temporary pending state.

Password update accepts `{password,confirmPassword}` and requires a verified provider recovery session plus its short-lived encrypted token-bound grant. Ordinary sessions, expired/used grants and mismatched passwords are rejected. Confirmed success clears temporary state and signs out; the client displays completion before returning to login. See [the authentication experience](../design/authentication-experience.md) for configuration and privacy boundaries.

Login accepts `{email,password,rememberMe?}`; `rememberMe` must be boolean and defaults to false. It controls HttpOnly browser-session versus 30-day persistent cookies in the server and refresh proxy. Only email/password are forwarded to Supabase. Success is `{message:"Signed in.",redirect:"/dashboard"}`; rejected credentials return a generic structured 401, invalid input returns 400, and unavailable configuration/provider/session storage returns 503. No tokens appear in the response body.

Public portfolio access is enforced by database visibility policies. A public portfolio website/API presentation is deferred; do not display a share-link control as functional before it exists.
