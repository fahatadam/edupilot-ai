# Authentication verification — 8 November 2026

The registration/recovery change adds shared schema tests, component interactions, actual gateway execution with test-only provider fixtures, encrypted-cookie tamper/expiry tests, callback-purpose checks and independent NestJS email verification tests. The browser suite exercises the production build on desktop and mobile, including registration navigation, custom academics, optional selections, keyboard controls, preliminary policy dialogs, honest unconfigured states and responsive overflow checks.

## Executed successfully

| Check                                                                       | Actual result                                                                                                                               |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm.cmd exec vitest run`                                                  | 142 tests passed across 21 files.                                                                                                           |
| Registration component tests after the final focus correction               | All 7 registration tests passed again, including first-invalid-field focus, custom entries, agreements and duplicate submission protection. |
| `pnpm.cmd typecheck:js`                                                     | Web, backend and shared TypeScript checks passed.                                                                                           |
| `pnpm.cmd lint`                                                             | Repository ESLint passed.                                                                                                                   |
| `pnpm.cmd format:check`                                                     | Repository Prettier checks passed; documentation changes were formatted and checked separately afterward.                                   |
| `pnpm.cmd build`                                                            | All 8 build tasks succeeded, including the final Next.js production compilation and standalone packaging.                                   |
| `pnpm.cmd test:e2e '--reporter=list,json'` with `PLAYWRIGHT_CHANNEL=msedge` | 38 browser tests passed, with 0 failures, skipped tests or flaky tests.                                                                     |
| `node infrastructure/scripts/capture-design.mjs --auth-only`                | 8 updated public-page screenshots captured at desktop 1440×1000 and mobile 390×844.                                                         |

The final browser run used installed Microsoft Edge with desktop and Pixel 7 emulation. Responsive checks covered widths from 320px to 1920px. Both keyboard tests confirmed that invalid registration fields receive focus after controls are re-enabled. The mobile navigation no longer covers fields, and the brand panel can grow to keep its value propositions and footer visible. Actual iPhone hardware and Safari were not tested.

One rebuild encountered a Windows `EPERM` while creating standalone symlinks inside the sandbox. The approved retry outside the sandbox completed successfully. After all 38 browser cases completed, the session's isolated Next.js test server was stopped to unblock runner shutdown; Playwright then reported `38 passed` and exited with code 0.

## Integration limits

Supabase credentials and a live test account are absent, so live signup, SMTP delivery, verification/resend, cross-device recovery and password update remain unverified. The test-only provider fixtures are confined to tests.

`pnpm.cmd test:db` was attempted and could not start: `supabase` is not available on this session’s PATH. The forward migration and its 25-case pgTAP suite are therefore not reported as executed. The earlier [foundation verification](foundation-verification.md) also records failed Supabase image downloads. After provisioning the CLI and a development database, apply migrations and run the existing RLS suite plus `supabase/tests/registration.test.sql`.

Before deployment:

1. Apply the forward registration migration before enabling the new form.
2. Configure the web/server Supabase URL and anon key, exact `SITE_URL`, a unique server-only `AUTH_FLOW_SECRET`, asymmetric signing keys and production SMTP.
3. Enable email confirmation and the matching eight-character/five-category password policy in Supabase.
4. Configure the signup/recovery email templates and exact callback allowlist from [the deployment guide](../deployment/deployment-guide.md).
5. Exercise actual verification/resend, unknown/existing recovery emails, used/expired links, cross-device token-hash callbacks, logout/revocation and independent API confirmation checks with consented accounts.
6. Execute student A/B/anonymous RLS tests, review the full public policies, and share rate/lock protection before multi-instance deployment.

Production screenshots contain public pages with account services unconfigured; password reset captures show the safe missing-link state. They do not show live accounts or successful email delivery.
