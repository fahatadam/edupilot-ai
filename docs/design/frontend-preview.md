# Frontend design preview

The current development phase runs EduPilot AI's frontend independently. Start it with `pnpm dev` (`pnpm.cmd dev` on PowerShell), then open `http://localhost:3000/dashboard`. Supabase, NestJS, Python, SMTP and an AI provider are not required.

## Mode and commands

`NEXT_PUBLIC_APP_MODE=preview` is the default, including when the setting is missing or unrecognised. Existing service credentials do not enable integrations. An explicit `connected` build restores the existing session gateway and verified-email route protection.

The public mode is fixed in the server and browser bundles by Next.js configuration. Restart development or rebuild production after changing it. Turbo includes web env files and the mode in build cache inputs. For Docker, the web build accepts `NEXT_PUBLIC_APP_MODE`; Compose forwards it from the root env file. Changing a runtime variable alone does not switch an existing production build.

```sh
pnpm dev             # frontend only
pnpm dev:web         # same frontend workflow
pnpm check:web       # frontend/shared lint and types; web and gateway tests
pnpm build           # frontend and its shared packages only
pnpm build:web       # same production build
pnpm test:e2e        # desktop/mobile preview checks after a web build
```

`pnpm dev:full` and `pnpm build:full` retain the complete application workflows. Existing root tests and CI still cover backend and AI code; frontend-only checks do not claim those services were tested.

## Local interactions

The student layout opens all student routes without creating an authentication session. A visible preview notice identifies fictional example data and explains that local changes reset on reload. Each mounted `Providers` owns its query client and a fresh typed preview adapter. Navigating between student pages retains changes; reloading, resetting the preview or leaving the workspace clears them. State is never saved in localStorage, sessionStorage or a database.

The example persona is Amina Yusuf. The course catalogue, academic choices and portfolio entries are design fixtures, not approved institutional data, delivered lessons or student achievements. Profile updates, course selection, portfolio creation/deletion and visibility choices update local state. Public visibility never publishes anything in preview mode. Dashboard counts reflect these local examples and are labelled accordingly.

EduTutor and Mentor support suggested prompts, local user messages, thread selection and new conversations. No assistant messages, AI answers, citations or completed learning activity are generated. Uploads, lessons and expansion modules retain their coming-soon states.

## Authentication screens

Registration keeps its four steps, shared validation, optional choices, mandatory agreements and back navigation. Completion explicitly states that no account was created or email sent. Password fields are cleared immediately. Only the pending preview email crosses auth pages in React memory.

Login validates inputs and opens the example dashboard without authenticating. Verification resend controls demonstrate cooldowns while explicitly stating no email was sent or address verified. Recovery previews an inbox screen and links to the new-password form. Reset validates both passwords, clears them, and states that no account password changed. `/reset-password?notice=invalid-link` shows expired-link guidance. Query parameters never establish verification or a real recovery grant.

Browser auth transports reject accidental real requests in preview mode. The proxy skips provider session refresh; auth pages skip pending cookies/provider checks. Auth and backend gateways return a non-cacheable `503 FRONTEND_PREVIEW` response before invoking services. The callback redirects to the preview screen without exchanging tokens or writing flow cookies.

## Reconnecting later

Set `NEXT_PUBLIC_APP_MODE=connected` in `apps/web/.env.local`, configure the existing Supabase/session gateway settings, and restart or rebuild the frontend. Use `pnpm dev:full` when developing the services together. For Compose, set the mode in root `.env` and rebuild web. See [environment configuration](../deployment/environment-configuration.md) and [authentication configuration](../deployment/deployment-guide.md#auth-configuration).

Connected mode continues to require provider-confirmed email verification and recovery grants. Preview records and passwords are never migrated into real accounts. Backend application code, database schema, RLS and AI application code are preserved for later work.

See [frontend preview verification](../testing/frontend-preview-verification.md) for executed tests, browser checks and integration limits.
