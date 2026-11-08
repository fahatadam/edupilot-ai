# Testing strategy

Tests cover behavior at important boundaries rather than just file presence. Backend integration tests import compiled output so NestJS decorator metadata is preserved.

| Layer                               | Coverage                                                                  | Command              |
| ----------------------------------- | ------------------------------------------------------------------------- | -------------------- |
| Dependency-free session security    | Redirect safety, matching mutation origins and streamed JSON limits       | pnpm test:foundation |
| Dependency-free internal token core | Matching, invalid, empty and Unicode credentials                          | pnpm test:ai-core    |
| Shared validators/API transport     | Browser identity injection, URL/file validation, tokens/errors            | pnpm test            |
| Frontend components                 | Accessible dialogs/progress, disabled auth, form validation               | pnpm test            |
| NestJS                              | Health, unauthorized access, roles, UUID/input rejection, JWT signatures  | pnpm test            |
| Internal HTTP contract              | Authenticated backend client request and response validation              | pnpm test            |
| FastAPI                             | Health, backend auth, invalid input, absent provider, sanitized errors    | pnpm test:ai         |
| Database                            | pgTAP RLS isolation, public visibility, trusted message write permissions | pnpm test:db         |
| Browser                             | Marketing/auth routes, protected redirects, desktop/mobile entry points   | pnpm test:e2e        |

The HTTP integration fixture is explicitly test-only. It is not used by application AI routes. A separate real FastAPI bridge probe is provided under infrastructure/scripts and expects an unconfigured provider to return a clear 503.

Login component tests cover field validation, password visibility, persistence selection, pending submission locks, neutral provider rejections, malformed responses, connection failure and validated redirect handling. Server tests exercise the actual cookie adapters and proxy with a fixture Supabase client: session/persistent refresh, cookie flags, deletion, authenticated redirects and failed cookie writes. Browser checks cover keyboard toggling, navigation, validation, sample-data disclosure and responsive layout. These fixtures do not prove live Supabase sign-in; that requires configured services and a test account.

Registration/recovery suites cover four-step state preservation, custom academics, optional choices, agreements, password rules/matching, duplicate requests, neutral recovery responses, resend cooldowns, expired/tampered/consumed grants and provider-confirmed callback purpose. Gateway fixtures execute the real orchestration and encrypted cookies; independent NestJS tests check matched confirmed users and unavailable provider handling. Browser tests exercise public production pages at 320–1920px, policy dialogs, keyboard controls and honest setup/missing-link states. Live provider mail and database execution remain separate requirements. See [authentication verification](authentication-verification.md).

Run JavaScript builds/strict type checks/lint and Python type/lint checks after installing the development dependencies. Playwright requires browser installation. Supabase tests require the CLI and local Docker database.

Build the web application before the browser suite. Playwright starts a dedicated production server on port 3100 with server reuse disabled, so a stale development process cannot mask broken hydration or serve old JavaScript. The landing suite covers responsive overflow, anchor destinations, account entry, navigation menus, ecosystem selection, module availability dialogs, mentor example tabs and privacy disclosures.

Before the pilot, add a complete email-verification/recovery flow test using local mail capture, consented live-provider evaluations, concurrency/performance checks and approved real course/profile journeys. Future retrieval tests must prove cross-student document isolation and citation grounding.

Only executed results may be reported as passing. See [foundation verification](foundation-verification.md) for current results and [initial verification](initial-verification.md) for the earlier restricted-network baseline. Hosted CI execution is separate from local verification.
