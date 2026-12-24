# EduWorkspace frontend

EduWorkspace is EduPilot AI's academic productivity module. This implementation adds the complete frontend preview at `/dashboard/workspace` inside the existing student application. Fictional sample records and browser-local interactions are used; no backend, database, storage, email or AI service is called.

## Implementation record

| Area | Implementation                                                     | Status   |
| ---- | ------------------------------------------------------------------ | -------- |
| 1    | Shared layout, provider, sidebar integration and legacy redirects  | Complete |
| 2    | EduWorkspace dashboard with derived overview and quick actions     | Complete |
| 3    | Document management and Markdown-style document editor             | Complete |
| 4    | Notes management with categories, tags and pinned notes            | Complete |
| 5    | Tasks, board, calendar view and academic assignments               | Complete |
| 6    | Academic projects with milestones and linked records               | Complete |
| 7    | Calendar views and study planner                                   | Complete |
| 8    | File and resource library with local uploads and previews          | Complete |
| 9    | TypeScript, lint, formatting, unit tests, build and browser checks | Complete |

## Routes

| Page                       | Route                                 |
| -------------------------- | ------------------------------------- |
| EduWorkspace dashboard     | `/dashboard/workspace`                |
| Document management        | `/dashboard/workspace/documents`      |
| Document editor            | `/dashboard/workspace/documents/[id]` |
| Notes management           | `/dashboard/workspace/notes`          |
| Tasks and assignments      | `/dashboard/workspace/tasks`          |
| Academic projects          | `/dashboard/workspace/projects`       |
| Calendar and study planner | `/dashboard/workspace/calendar`       |
| File and resource library  | `/dashboard/workspace/library`        |

The global sidebar item lives in `apps/web/data/dashboardNavigation.ts`, with the connected shell entry in `apps/web/components/app-shell.tsx`. Existing `/modules/eduworkspace`, `/modules/workspace` and `/dashboard/coming-soon/eduworkspace` paths redirect to `/dashboard/workspace`. The module reuses the existing student shell, sidebar and preview notice rather than creating another application shell.

## Architecture

- `apps/web/types/eduworkspace.ts` defines strict types for folders, documents, notes, tasks, assignments, projects, milestones, events, resources and activity.
- `apps/web/data/eduworkspace.ts` holds independent fictional fixtures, each marked `isSample: true`.
- `apps/web/features/eduworkspace/eduworkspace-context.tsx` owns `EduWorkspaceProvider` and `useEduWorkspace`, including local CRUD, duplication, folder management, milestones, activity, reset and derived helpers.
- `apps/web/features/eduworkspace/eduworkspace-service.ts` defines typed future service boundaries and endpoint templates. It is not called by preview components and performs no network requests.
- `apps/web/features/eduworkspace/components/` contains the shell, dashboard and the six feature workspaces. Shared `@edupilot/ui` `Button`, `Input`, `Select`, `Textarea` and `Dialog` components are reused with Lucide icons.
- `apps/web/app/(student)/dashboard/workspace/` contains the App Router layout and pages.
- `apps/web/app/eduworkspace.css` contains scoped responsive styles imported from `globals.css`.

## Feature behaviour

### Dashboard

The dashboard derives dataset, task, project and deadline summaries from current local state, provides working quick-action links, lists recent documents, tasks, events, activity and productivity counts, and exposes clearly disabled AI suggestion buttons labelled as pending integration. Deep links `?new=1` open creation dialogs on document, task and project pages.

### Documents and editor

Document management supports category tabs, search, grid/list views, folder creation/renaming/deletion, document creation from seven templates, rename, duplicate, move, star, archive and confirmed deletion. The editor supports:

- Title updates, undo/redo, local save state and last-saved timestamps.
- Markdown-style paragraph styles (paragraph, H1-H3, block quote), bold, italic, underline, strikethrough, highlight, bulleted/numbered/checklist lists, block quotes, code blocks, links, tables and image placeholders.
- Write, split and preview modes, a generated heading outline with cursor navigation, word and character counts, and a responsive page-like writing area.
- Local TXT export through the export dialog. PDF and DOCX export controls are disabled and labelled pending.
- A share dialog that updates local sample metadata only and states that sharing is not connected.
- An AI writing panel with suggested actions that are disabled and labelled pending. No AI response is generated.

The editor is a Markdown-style textarea and preview rather than a full rich-text engine. Font family, font size, text colour and indentation are not implemented as formatting controls, and alignment controls are explicitly labelled interface previews that do not alter Markdown output.

### Notes

Notes support a three-panel layout, categories, tag editing, pinning, search, sorting, creation, editing, duplication, archiving, permanent deletion with confirmation and restoring from recently deleted. A Markdown-style toolbar inserts headings, bold, italic, highlight, lists, checklists, code blocks and links. AI note actions (summarise, flashcards, study questions) are disabled and labelled pending.

### Tasks and assignments

Tasks include derived totals for pending, completed, overdue and upcoming items; views for all tasks, my day, upcoming, overdue and completed; filtering, sorting, list/board/calendar layouts and status changes with keyboard-accessible controls. The task form covers title, description, category, priority, due date/time, project, reminder and status. Assignment records cover course, lecturer, deadline, submission status, associated document, priority and project, with create/edit/delete/duplicate/complete/reopen actions.

### Academic projects

Projects support card and workspace views, create/edit/delete forms, progress derived from milestones, milestone toggling and addition, and tabs for overview, tasks, documents, notes, resources and activity. Documents, notes and resources can be linked to a project without duplicating them. Integration fields store identifiers for ResearchMate projects and DataLab datasets/reports only; preview mode never fetches other modules.

### Calendar and study planner

The calendar supports month, week, day and agenda views, previous/today/next navigation, category filters, event creation and editing, event details, deletion and study sessions with subject, goal, duration and completion tracking. Reminders are stored locally and no notification is sent. External calendar synchronisation is not implemented.

### File and resource library

The library supports drag-and-drop and browse-file selection, per-file validation, progress/status states, removal, folder navigation, search, filters, sort, grid/list views and confirmed deletion. Accepted local extensions are PDF, DOCX, PPTX, XLSX, CSV, PNG, JPG/JPEG and TXT, with a 10 MB per-file limit.

Local previews available in the upload dialog:

- TXT and CSV content previews, with CSV rendered as a small table.
- PNG/JPG images through a temporary browser object URL.
- PDF through a temporary browser object URL.
- DOCX, PPTX and XLSX show metadata only and explicitly state that content processing is pending.

Temporary object URLs are revoked when an entry is removed or saved. Files never leave the browser and are never sent to a server.

## Local persistence and honesty boundaries

EduWorkspace sample state is persisted in browser `localStorage` under `edupilot.eduworkspace.sample.v1`, separately from the other dashboard modules' React-memory preview state. Reloading retains workspace edits until the user resets sample data or clears browser storage. All sample records are explicitly fictional and marked `isSample: true`.

The following remain pending and are labelled as such in the interface:

- AI productivity assistance through the existing EduPilot AI provider gateway.
- Backend authentication, authorisation, persistence, file storage and server-side document processing.
- PDF and DOCX export, sharing, reminders/notifications and external calendar sync.
- Cross-module record retrieval and synchronisation with ResearchMate and DataLab.

## Future backend integration

The existing architecture is preserved: Next.js frontend/session gateway to NestJS REST, Supabase storage/PostgreSQL and the existing intelligence provider gateway for AI. Logical future services are document management/processing, notes, tasks, academic projects, calendar, resource management and AI productivity assistance. None are implemented as duplicate applications here, and no keys or direct provider credentials are exposed.

`apps/web/features/eduworkspace/eduworkspace-service.ts` provides the typed boundary for later transport wiring. Its endpoint templates are local placeholders rather than claims that those routes are deployed. Replacing the local provider with real calls must preserve authorisation, ownership and RLS boundaries and keep AI interpretation separate from deterministic record operations.

## Verification

See [EduWorkspace verification](../testing/eduworkspace-verification.md) for the exact checks and results from this implementation.
