# Student dashboard frontend

The student dashboard uses fictional, typed local data. Authentication, backend, database, email and model services are outside this phase. Existing connected implementations remain available for later integration.

## Implementation record

| Phase | Work                                                                  | Status   |
| ----- | --------------------------------------------------------------------- | -------- |
| 1     | Design tokens, typed mock data, shared memory state, responsive shell | Complete |
| 2     | Student dashboard and derived progress summaries                      | Complete |
| 3     | Tutor, Mentor, Academy, lessons, portfolio editor and preview         | Complete |
| 4     | Profile, activity, settings, notifications, support, future modules   | Complete |
| 5     | Responsive, accessibility, interaction and production verification    | Complete |

Canonical routes use `/dashboard/...` within the existing student layout. No nested application shell is introduced. Local state is scoped to that layout, survives client navigation and resets on reload or explicit reset. No browser storage or remote transport is used by new dashboard features.

Data models live in `apps/web/types/dashboard.ts`; independent fictional fixtures live in `apps/web/data`. Course content is original demonstration material, ratings and opportunities are samples, chat replies are authored static examples and references are explicitly not retrieved citations.

Actual checks for this implementation are recorded below and in [dashboard verification](../testing/student-dashboard-verification.md). Historical verification of other features is recorded separately.

Phase 1: strict web TypeScript, ESLint and the frontend production build passed. Eight state/validation tests and four desktop/mobile shell browser tests passed. Shell overflow checks covered 320, 390, 768, 1024 and 1440px. The first browser interaction run had an ambiguous test selector; the corrected run passed. Windows test-server cleanup required running the browser checks outside the restricted sandbox. Module and supporting-page navigation coverage will be completed as those routes are built.

Phase 2: strict web TypeScript, ESLint and the production build passed. All six desktop/mobile shell and overview browser checks passed, including chart controls, calculated completion and explicit fictional-opportunity disclosures. Desktop/mobile screenshots were visually reviewed. A strict indexing error in the activity icon class was fixed before the passing checks.

Phase 3: strict web TypeScript, ESLint and the frontend production build passed, including 12 course detail and 48 original sample lesson paths. All 16 desktop/mobile overview and MVP browser checks passed: authored replies, filename attachments, replay, deletion, roadmap progression, course filters, local enrolment, lesson completion, saved notes, project validation, preview and confirmed deletion. Overflow checks covered all MVP pages at 320, 390, 768, 1024 and 1440px; observed service requests and browser errors were empty.

Phase 4: strict web TypeScript, ESLint and the frontend production build passed. All ten desktop/mobile supporting-page checks passed, covering profile validation, saved edits and cancelled drafts; light/dark/system themes; shared local privacy preferences; notification read/delete/filter/empty states; support validation and guide navigation; all sixteen sidebar destinations; invalid-course guidance; and supporting-page overflow at 320, 390, 768, 1024 and 1440px. Observed service requests and browser errors were empty. A settings language union and an unused import were corrected before the passing static checks.

Phase 5 review increased small labels to a readable 12px minimum, corrected inherited tab backgrounds in dark mode, made mobile quick access a single column, added sample last-accessed dates and focused the first invalid portfolio editor field. The legacy future-module routes now highlight their corresponding sidebar destinations. Image validation displays an accessible error inside the active editor. Web TypeScript, ESLint, formatting, 107 frontend/gateway tests and the production build passed. The full browser run passed 82 of 86 cases; all four affected cases passed after selector and image-error corrections. Final desktop/mobile captures completed, including dark settings; the responsive dashboard, Tutor and lesson references were visually reviewed. See [the verification record](../testing/student-dashboard-verification.md) for the commands and rerun scope.
