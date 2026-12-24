# EduWorkspace verification - 24 December 2026

This record covers the frontend-only EduWorkspace preview with fictional sample data and browser-local interactions. No backend, Supabase, database, storage, email or AI service was started or used. Changed and new files were verified on Windows in preview mode.

## Final checks

| Check                                                                     | Actual result                                                                                        |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm.cmd --filter @edupilot/web typecheck`                               | Passed after the final formatting pass.                                                              |
| `pnpm.cmd lint:web`                                                       | Passed after the final formatting pass.                                                              |
| `pnpm.cmd exec prettier --check <changed and new files>`                  | Passed; all matched files use Prettier code style.                                                   |
| `pnpm.cmd exec vitest run --project gateway --project web --maxWorkers=1` | 18 test files and 140 tests passed.                                                                  |
| `NEXT_PUBLIC_APP_MODE=preview pnpm.cmd --filter @edupilot/web build`      | Passed. All eight workspace routes plus `/dashboard/workspace/documents/[id]` compiled successfully. |
| `git diff --check`                                                        | Passed.                                                                                              |

## Frontend unit tests

`apps/web/tests/eduworkspace.test.tsx` adds 12 tests covering:

1. Dashboard disclosures, derived AI context, quick links and disabled assistant.
2. Document folder creation, document creation, search, categories and stars.
3. Document editor prefix replacement, undo/redo, strikethrough preview, local save and TXT export.
4. Missing document handling without throwing or requesting a backend.
5. Note creation, editing, pinning, search, deletion and restoration.
6. Task creation, completion and reopening across list, board and calendar views.
7. Task prefill from a project deep link.
8. Project creation/editing, milestone tracking and document/note/resource linking.
9. Cross-module project identifiers without fetching other modules.
10. Calendar event creation, view switching, filters and study completion.
11. Upload validation, TXT preview, resource addition and folder management.
12. Local image preview and object URL revocation when a file is removed.

The tests avoid fabricating backend responses and assert that `fetch` is never called.

Local timeout note: two default two-worker runs on this machine hit the existing 5000 ms timeout in `apps/web/tests/registration-form.test.tsx` while the heavier EduWorkspace suite ran concurrently. The registration test file passed 8/8 in isolation, and the complete web/gateway suite passed 140/140 with `--maxWorkers=1`. No existing test assertions or timeout configuration were changed.

## Browser checks

Browser checks used the preview production build with installed Microsoft Edge (`PLAYWRIGHT_CHANNEL=msedge`). Because the Playwright `webServer` command prints the existing `next start`/`output: standalone` warning and its child can hang during local Windows teardown, focused checks were run against a manually started `next start` preview server on `127.0.0.1:3100` with a temporary local Playwright config. The temporary config was removed afterwards.

| Browser check                                                                                                 | Actual result                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend-preview.spec.ts` (chromium, all routes in the file)                                                 | 7 of 8 passed in the full-file run, including `student pages open directly without service requests or browser errors`, which opened all eight EduWorkspace routes with no service requests or browser errors. |
| `frontend-preview.spec.ts` - `legacy profile changes survive navigation and reset with the preview workspace` | Failed once on a 5000 ms locator timeout under local load; passed on isolated rerun (18.5 s). No EduWorkspace code changed this profile flow.                                                                  |
| `frontend-preview.spec.ts` and `student-supporting.spec.ts` - route-opening test on mobile                    | Passed (47.2 s).                                                                                                                                                                                               |
| `student-supporting.spec.ts` - `all sidebar routes navigate to one responsive frontend shell` (chromium)      | Passed (53.8 s), covering the EduWorkspace sidebar destination, nested workspace routes, overflow at 320, 390, 768, 1024 and 1440 px, and the workspace 404 path.                                              |
| `student-supporting.spec.ts` - `all sidebar routes navigate to one responsive frontend shell` (mobile)        | Passed (1.1 m).                                                                                                                                                                                                |

The complete `pnpm test:e2e` suite was not run locally. Focused checks covered the new routes, sidebar integration, responsive overflow and preview-mode service-request boundaries.

## Known preview limitations

- Document editing is Markdown-style textarea editing with preview, not a full rich-text editor. Font family, font size, text colour and indentation are not implemented; alignment controls are interface previews only.
- Real export is limited to TXT. PDF and DOCX export are disabled and labelled pending.
- AI writing, note and project assistant actions are disabled and labelled pending. No AI responses are fabricated.
- Uploads stay in the browser with a 10 MB per-file limit. Content previews are limited to TXT/CSV text, images and PDF object URLs; DOCX/PPTX/XLSX show metadata only. Saved files are browser-local records, not uploaded storage objects.
- Reminders, sharing, external calendar sync, server persistence and cross-module record retrieval/synchronisation remain pending backend integration.
