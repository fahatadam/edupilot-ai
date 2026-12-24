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

The student layout opens all student routes without creating an authentication session. A visible preview notice identifies fictional example data and explains that local changes reset on reload. The dashboard shell owns a typed `DashboardProvider` with React memory state; legacy connected components retain their existing service architecture. Navigating between student pages retains changes; reloading, resetting the preview or leaving the workspace clears them. State is never saved in localStorage, sessionStorage or a database.

The dashboard persona is Fahad Abdullahi, a fictional 300-level Computer Science student at Federal University Dutse. Profile fields accept other institutions and custom academic choices. Counts, activities, ratings, skill proficiency, roadmap progress and opportunities are explicitly demonstration data. Profile completeness, portfolio completeness and course progress are calculated from the local records. Public visibility and discoverability preferences never publish or expose anything.

EduTutor and Mentor provide conversation search, new/select/delete controls, suggested prompts, local user messages, copy/replay controls and a typing demonstration. Assistant bubbles contain authored static examples labelled “Prepared demonstration”; they are not AI generation or analysis of the student's question. Learning-reference links are explicitly not retrieved citations. Attachment controls retain filenames only and never read or upload document contents.

Learning Academy includes twelve sample courses across ten categories and 48 original written demonstration lessons. Search, difficulty/category filters, sorting, pagination, local enrolment, lesson completion and notes share local state. Video placeholders load no video or external media. Portfolio editors cover introduction, education, projects, skills, certificates, experience and social links, with validated URLs, confirmed deletion and an unpublished preview. Profile and project image choices create local object URLs for PNG/JPEG/WebP files under 2 MB; the provider revokes them on reset or unmount.

Supporting pages include editable profiles, activity filters, local settings, light/dark/system themes, notification read/delete controls, FAQ search, guides and a validated support demonstration that sends nothing. The collapsible sidebar, mobile drawer, global search, help and profile menus share one responsive shell. Four future modules (CareerPilot, OpportunityHub, EduTalent Network and Global Student Network) have reusable Coming Soon pages without working services.

EduWorkspace is available from `/dashboard/workspace` and persists its fictional sample records in browser `localStorage` under `edupilot.eduworkspace.sample.v1`, separately from the other dashboard's React-memory state, so local workspace edits survive reload until reset. It covers documents, a Markdown-style document editor, notes, tasks and assignments, academic projects, calendar and study planner, and a resource library. Uploads stay in the browser, previews are limited to supported local formats, and document export downloads TXT only. AI actions are disabled and labelled as pending; PDF/DOCX export, reminders, sharing, server persistence and cross-module record synchronization wait for backend integration. See [the EduWorkspace implementation record](eduworkspace.md).

Canonical student routes are `/dashboard`, `/dashboard/activity`, `/dashboard/edututor`, `/dashboard/mentor`, `/dashboard/academy`, `/dashboard/academy/courses/[id]`, `/dashboard/academy/courses/[id]/lessons/[lessonId]`, `/dashboard/portfolio`, `/dashboard/portfolio/preview`, `/dashboard/profile`, `/dashboard/settings`, `/dashboard/notifications`, `/dashboard/support`, `/dashboard/coming-soon/[module]`, `/dashboard/workspace`, `/dashboard/workspace/documents`, `/dashboard/workspace/documents/[id]`, `/dashboard/workspace/notes`, `/dashboard/workspace/tasks`, `/dashboard/workspace/projects`, `/dashboard/workspace/calendar` and `/dashboard/workspace/library`. Existing `/profile`, `/onboarding`, `/edututor`, `/mentor`, `/academy`, `/portfolio`, `/settings`, `/modules/[module]` and legacy module paths remain usable.

## Authentication screens

Registration keeps its four steps, shared validation, optional choices, mandatory agreements and back navigation. Completion explicitly states that no account was created or email sent. Password fields are cleared immediately. Only the pending preview email crosses auth pages in React memory.

Login validates inputs and opens the example dashboard without authenticating. Verification resend controls demonstrate cooldowns while explicitly stating no email was sent or address verified. Recovery previews an inbox screen and links to the new-password form. Reset validates both passwords, clears them, and states that no account password changed. `/reset-password?notice=invalid-link` shows expired-link guidance. Query parameters never establish verification or a real recovery grant.

Browser auth transports reject accidental real requests in preview mode. The proxy skips provider session refresh; auth pages skip pending cookies/provider checks. Auth and backend gateways return a non-cacheable `503 FRONTEND_PREVIEW` response before invoking services. The callback redirects to the preview screen without exchanging tokens or writing flow cookies.

## Reconnecting later

Set `NEXT_PUBLIC_APP_MODE=connected` in `apps/web/.env.local`, configure the existing Supabase/session gateway settings, and restart or rebuild the frontend. Use `pnpm dev:full` when developing the services together. For Compose, set the mode in root `.env` and rebuild web. See [environment configuration](../deployment/environment-configuration.md) and [authentication configuration](../deployment/deployment-guide.md#auth-configuration).

Connected mode continues to require provider-confirmed email verification and recovery grants. Preview records and passwords are never migrated into real accounts. Backend application code, database schema, RLS and AI application code are preserved for later work.

See [student dashboard](student-dashboard.md) and [EduWorkspace](eduworkspace.md) for the implementation records, and [frontend preview verification](../testing/frontend-preview-verification.md) for the earlier disconnection checks. Dashboard verification is in [student dashboard verification](../testing/student-dashboard-verification.md), and EduWorkspace checks are recorded in [EduWorkspace verification](../testing/eduworkspace-verification.md).
