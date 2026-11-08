# Frontend preview verification — 8 November 2026

This is the historical verification of frontend disconnection before the student dashboard expansion. The current dashboard uses Fahad's fictional profile and labelled authored chat examples. See [student dashboard verification](student-dashboard-verification.md) for the current checks.

The frontend runs independently in default preview mode. NestJS, Supabase, SMTP, database migrations and AI providers were not started or used for this verification.

## Executed checks

| Check                                                                                  | Actual result                                                                                              |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `pnpm exec vitest run --project gateway --project web`                                 | 99 tests passed across 14 files                                                                            |
| Workspace component tests after the final conversation copy correction                 | 2 tests passed                                                                                             |
| `pnpm typecheck:web`                                                                   | Passed; Next route declarations generated and frontend/shared TypeScript checked                           |
| `pnpm lint`                                                                            | Passed; the subsequently changed conversation/component/browser test files also passed a targeted lint run |
| `pnpm format:check`                                                                    | Passed                                                                                                     |
| `pnpm build`, followed by `pnpm build:web` after the final UI correction               | Both passed; only web and five shared packages built                                                       |
| Final Playwright run of `frontend-preview.spec.ts` and `registration-recovery.spec.ts` | 30 desktop/mobile checks passed                                                                            |

Browser checks used installed Microsoft Edge through `PLAYWRIGHT_CHANNEL=msedge`, with desktop and Pixel 7 projects. Responsive checks covered widths from 320px to 1920px across student/authentication layouts. This is browser emulation, not physical iPhone/Android device verification.

The initial complete 54-case browser run passed 51 checks. Its nine-page navigation case exceeded the original 30-second test deadline, and both conversation cases selected an alert instead of the interface's accessible status message. The deadline/selector were corrected. Visual review also caught preview guidance rendered as the conversation heading; it was moved into supporting text, and the original heading was restored and checked in component/browser tests. The final 30-case run rechecked all frontend and registration/recovery cases successfully. The 24 unchanged landing/login cases had already passed in the complete run.

Windows sandbox restrictions prevented the initial browser runner from shutting down its isolated server after testing. The server identity was verified before stopping only that process on port 3100. The final browser run executed outside the sandbox and exited normally with code 0; no unrelated development server was stopped.

## Behaviour verified

- Direct access to every student page without authentication or service requests.
- Per-workspace state isolation, defensive snapshots, input validation and invalid academic relationships.
- Local profile updates across navigation and reset of both drafts and query cache.
- Example course search, level filters, pagination, local selection and duplicate-count prevention.
- Portfolio creation, public-preview visibility, cancellation/deletion and reset on reload without publishing.
- Local user messages, new/select conversation controls and absence of assistant replies.
- Login, four registration steps, custom academic entries, optional selections, mandatory agreements, password rules, matching, visibility and back navigation.
- Registration email carried to verification in memory, resend cooldowns, email correction, neutral recovery previews and reset/expired-link states without creating accounts, sending emails or changing passwords.
- No browser API/service requests during preview interactions and no draft/password persistence in localStorage or sessionStorage.
- Preview server/client guards even with fixture service keys; connected-mode verified-email and session gates retained in unit tests.

Desktop/mobile screenshots were inspected locally for dashboard, registration, reset and conversation layouts. Only fictional example records were used.

## Scope limits

Connected authentication tests use mocked provider sessions. No live Supabase delivery, password update, token verification, database/RLS, backend, AI or Docker integration is claimed. Those applications and their existing CI coverage are retained for the later integration phase. See [frontend preview](../design/frontend-preview.md) for mode configuration and frontend-only commands.
