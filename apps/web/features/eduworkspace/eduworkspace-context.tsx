'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { initialEduWorkspaceState } from '@/data/eduworkspace';
import type {
  AcademicAssignment,
  AcademicProject,
  CalendarEvent,
  EduWorkspaceState,
  ProjectMilestone,
  ResourceFile,
  WorkspaceActivity,
  WorkspaceDocument,
  WorkspaceDocumentType,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceTask,
  WorkspaceTaskStatus,
} from '@/types/eduworkspace';

export const EDUWORKSPACE_STORAGE_KEY = 'edupilot.eduworkspace.sample.v1';

export function eduworkspaceIdentifier(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
}

function now() {
  return new Date().toISOString();
}

export function documentTemplateContent(type: WorkspaceDocumentType, title: string) {
  const templates: Record<WorkspaceDocumentType, string> = {
    'Blank Document': '',
    'Academic Assignment': `# ${title}\n\n## Assignment question\n\n## Approach\n\n## Working notes\n\n## References\n`,
    'Research Paper': `# ${title}\n\n## Abstract\n\n## Introduction\n\n## Research questions\n\n## Methodology\n\n## Discussion\n\n## Conclusion\n\n## References\n`,
    'Project Report': `# ${title}\n\n## Project overview\n\n## Objectives\n\n## Milestones\n\n## Progress\n\n## Challenges\n\n## Next steps\n`,
    'Meeting Notes': `# ${title}\n\n## Attendees\n\n## Agenda\n\n## Decisions\n\n## Action items\n`,
    'SIWES Report': `# ${title}\n\n## Placement overview\n\n## Weekly activities\n\n## Skills developed\n\n## Supervisor feedback\n\n## Reflection\n`,
    'Study Notes': `# ${title}\n\n## Key ideas\n\n## Definitions\n\n## Questions to revisit\n\n## Summary\n`,
  };
  return templates[type];
}

interface EduWorkspaceContextValue {
  ready: boolean;
  state: EduWorkspaceState;
  addActivity: (activity: Omit<WorkspaceActivity, 'id' | 'createdAt'>) => void;
  addFolder: (name: string) => WorkspaceFolder;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;
  createDocument: (input: {
    title: string;
    type: WorkspaceDocumentType;
    folderId: string | null;
    projectId?: string;
  }) => WorkspaceDocument;
  updateDocument: (document: WorkspaceDocument) => void;
  deleteDocument: (id: string) => void;
  duplicateDocument: (id: string) => WorkspaceDocument | null;
  moveDocument: (id: string, folderId: string | null) => void;
  createNote: (input?: Partial<WorkspaceNote>) => WorkspaceNote;
  updateNote: (note: WorkspaceNote) => void;
  deleteNote: (id: string) => void;
  permanentDeleteNote: (id: string) => void;
  restoreNote: (id: string) => void;
  duplicateNote: (id: string) => WorkspaceNote | null;
  createTask: (
    input: Omit<WorkspaceTask, 'id' | 'createdAt' | 'updatedAt' | 'isSample'>,
  ) => WorkspaceTask;
  updateTask: (task: WorkspaceTask) => void;
  deleteTask: (id: string) => void;
  duplicateTask: (id: string) => WorkspaceTask | null;
  setTaskStatus: (id: string, status: WorkspaceTaskStatus) => void;
  createAssignment: (
    input: Omit<AcademicAssignment, 'id' | 'updatedAt' | 'isSample'>,
  ) => AcademicAssignment;
  updateAssignment: (assignment: AcademicAssignment) => void;
  deleteAssignment: (id: string) => void;
  createProject: (
    input: Omit<AcademicProject, 'id' | 'updatedAt' | 'isSample' | 'milestones'> & {
      milestones?: ProjectMilestone[];
    },
  ) => AcademicProject;
  updateProject: (project: AcademicProject) => void;
  deleteProject: (id: string) => void;
  addMilestone: (projectId: string, title: string, dueDate: string) => void;
  toggleMilestone: (projectId: string, milestoneId: string) => void;
  removeMilestone: (projectId: string, milestoneId: string) => void;
  createEvent: (
    input: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt' | 'isSample'>,
  ) => CalendarEvent;
  updateEvent: (event: CalendarEvent) => void;
  deleteEvent: (id: string) => void;
  createResource: (input: Omit<ResourceFile, 'id' | 'uploadedAt' | 'isSample'>) => ResourceFile;
  updateResource: (resource: ResourceFile) => void;
  deleteResource: (id: string) => void;
  moveResource: (id: string, folderId: string | null) => void;
  resetSample: () => void;
}

const EduWorkspaceContext = createContext<EduWorkspaceContextValue | null>(null);

export function EduWorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<EduWorkspaceState>(() => initialEduWorkspaceState());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(EDUWORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<EduWorkspaceState>;
        if (Array.isArray(parsed.documents) && Array.isArray(parsed.tasks)) {
          setState((current) => ({ ...current, ...parsed }));
        }
      }
    } catch {
      // Local sample persistence is best-effort; storage may be unavailable.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(EDUWORKSPACE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // In-memory preview state remains valid when storage is blocked.
    }
  }, [ready, state]);

  const value = useMemo<EduWorkspaceContextValue>(() => {
    function addActivity(activity: Omit<WorkspaceActivity, 'id' | 'createdAt'>) {
      setState((current) => ({
        ...current,
        activity: [
          { ...activity, id: eduworkspaceIdentifier('activity'), createdAt: now() },
          ...current.activity,
        ].slice(0, 120),
      }));
    }

    return {
      ready,
      state,
      addActivity,
      addFolder(name) {
        const folder: WorkspaceFolder = {
          id: eduworkspaceIdentifier('folder'),
          name: name.trim() || 'Untitled folder',
          createdAt: now(),
          isSample: true,
        };
        setState((current) => ({ ...current, folders: [...current.folders, folder] }));
        addActivity({
          type: 'Document',
          title: 'Created a folder',
          detail: folder.name,
          href: '/dashboard/workspace/documents',
        });
        return folder;
      },
      renameFolder(id, name) {
        const nextName = name.trim();
        if (!nextName) return;
        setState((current) => ({
          ...current,
          folders: current.folders.map((folder) =>
            folder.id === id ? { ...folder, name: nextName } : folder,
          ),
        }));
      },
      deleteFolder(id) {
        setState((current) => ({
          ...current,
          folders: current.folders.filter((folder) => folder.id !== id),
          documents: current.documents.map((document) =>
            document.folderId === id ? { ...document, folderId: null } : document,
          ),
          resources: current.resources.map((resource) =>
            resource.folderId === id ? { ...resource, folderId: null } : resource,
          ),
        }));
      },
      createDocument(input) {
        const timestamp = now();
        const document: WorkspaceDocument = {
          id: eduworkspaceIdentifier('document'),
          title: input.title.trim() || 'Untitled document',
          type: input.type,
          folderId: input.folderId,
          owner: 'Preview student',
          status: 'Draft',
          content: documentTemplateContent(input.type, input.title.trim() || 'Untitled document'),
          starred: false,
          archived: false,
          shared: false,
          projectId: input.projectId,
          createdAt: timestamp,
          updatedAt: timestamp,
          isSample: true,
        };
        setState((current) => ({
          ...current,
          documents: [document, ...current.documents],
        }));
        addActivity({
          type: 'Document',
          title: 'Created a document',
          detail: document.title,
          href: `/dashboard/workspace/documents/${document.id}`,
        });
        return document;
      },
      updateDocument(document) {
        setState((current) => ({
          ...current,
          documents: current.documents.map((item) =>
            item.id === document.id ? { ...document, updatedAt: now() } : item,
          ),
        }));
      },
      deleteDocument(id) {
        setState((current) => ({
          ...current,
          documents: current.documents.filter((item) => item.id !== id),
          assignments: current.assignments.map((assignment) =>
            assignment.associatedDocumentId === id
              ? { ...assignment, associatedDocumentId: undefined }
              : assignment,
          ),
        }));
      },
      duplicateDocument(id) {
        const source = state.documents.find((item) => item.id === id);
        if (!source) return null;
        const timestamp = now();
        const copy: WorkspaceDocument = {
          ...structuredClone(source),
          id: eduworkspaceIdentifier('document'),
          title: `${source.title} (copy)`,
          status: 'Draft',
          starred: false,
          shared: false,
          createdAt: timestamp,
          updatedAt: timestamp,
          isSample: true,
        };
        setState((current) => ({ ...current, documents: [copy, ...current.documents] }));
        addActivity({
          type: 'Document',
          title: 'Duplicated a document',
          detail: copy.title,
          href: `/dashboard/workspace/documents/${copy.id}`,
        });
        return copy;
      },
      moveDocument(id, folderId) {
        setState((current) => ({
          ...current,
          documents: current.documents.map((item) =>
            item.id === id ? { ...item, folderId, updatedAt: now() } : item,
          ),
        }));
      },
      createNote(input = {}) {
        const timestamp = now();
        const note: WorkspaceNote = {
          id: eduworkspaceIdentifier('note'),
          title: input.title?.trim() || 'Untitled note',
          content: input.content ?? '',
          category: input.category ?? 'Lecture Notes',
          tags: input.tags ?? [],
          pinned: input.pinned ?? false,
          archived: input.archived ?? false,
          deleted: false,
          projectId: input.projectId,
          createdAt: timestamp,
          updatedAt: timestamp,
          isSample: true,
        };
        setState((current) => ({ ...current, notes: [note, ...current.notes] }));
        addActivity({
          type: 'Note',
          title: 'Created a note',
          detail: note.title,
          href: '/dashboard/workspace/notes',
        });
        return note;
      },
      updateNote(note) {
        setState((current) => ({
          ...current,
          notes: current.notes.map((item) =>
            item.id === note.id ? { ...note, updatedAt: now() } : item,
          ),
        }));
      },
      deleteNote(id) {
        setState((current) => ({
          ...current,
          notes: current.notes.map((item) =>
            item.id === id ? { ...item, deleted: true, pinned: false, updatedAt: now() } : item,
          ),
        }));
      },
      permanentDeleteNote(id) {
        setState((current) => ({
          ...current,
          notes: current.notes.filter((item) => item.id !== id),
        }));
      },
      restoreNote(id) {
        setState((current) => ({
          ...current,
          notes: current.notes.map((item) =>
            item.id === id ? { ...item, deleted: false, updatedAt: now() } : item,
          ),
        }));
      },
      duplicateNote(id) {
        const source = state.notes.find((item) => item.id === id);
        if (!source) return null;
        const timestamp = now();
        const copy: WorkspaceNote = {
          ...structuredClone(source),
          id: eduworkspaceIdentifier('note'),
          title: `${source.title} (copy)`,
          pinned: false,
          deleted: false,
          createdAt: timestamp,
          updatedAt: timestamp,
          isSample: true,
        };
        setState((current) => ({ ...current, notes: [copy, ...current.notes] }));
        return copy;
      },
      createTask(input) {
        const timestamp = now();
        const task: WorkspaceTask = {
          ...input,
          title: input.title.trim() || 'Untitled task',
          id: eduworkspaceIdentifier('task'),
          createdAt: timestamp,
          updatedAt: timestamp,
          isSample: true,
        };
        setState((current) => ({ ...current, tasks: [task, ...current.tasks] }));
        addActivity({
          type: 'Task',
          title: 'Created a task',
          detail: task.title,
          href: '/dashboard/workspace/tasks',
        });
        return task;
      },
      updateTask(task) {
        setState((current) => ({
          ...current,
          tasks: current.tasks.map((item) =>
            item.id === task.id ? { ...task, updatedAt: now() } : item,
          ),
        }));
      },
      deleteTask(id) {
        setState((current) => ({
          ...current,
          tasks: current.tasks.filter((item) => item.id !== id),
          events: current.events.map((event) =>
            event.associatedTaskId === id ? { ...event, associatedTaskId: undefined } : event,
          ),
        }));
      },
      duplicateTask(id) {
        const source = state.tasks.find((item) => item.id === id);
        if (!source) return null;
        const timestamp = now();
        const copy: WorkspaceTask = {
          ...structuredClone(source),
          id: eduworkspaceIdentifier('task'),
          title: `${source.title} (copy)`,
          status: 'To Do',
          createdAt: timestamp,
          updatedAt: timestamp,
          isSample: true,
        };
        setState((current) => ({ ...current, tasks: [copy, ...current.tasks] }));
        return copy;
      },
      setTaskStatus(id, status) {
        setState((current) => ({
          ...current,
          tasks: current.tasks.map((item) =>
            item.id === id ? { ...item, status, updatedAt: now() } : item,
          ),
        }));
        const task = state.tasks.find((item) => item.id === id);
        if (task && status === 'Completed') {
          addActivity({
            type: 'Task',
            title: 'Completed a task',
            detail: task.title,
            href: '/dashboard/workspace/tasks',
          });
        }
      },
      createAssignment(input) {
        const assignment: AcademicAssignment = {
          ...input,
          id: eduworkspaceIdentifier('assignment'),
          updatedAt: now(),
          isSample: true,
        };
        setState((current) => ({
          ...current,
          assignments: [assignment, ...current.assignments],
        }));
        return assignment;
      },
      updateAssignment(assignment) {
        setState((current) => ({
          ...current,
          assignments: current.assignments.map((item) =>
            item.id === assignment.id ? { ...assignment, updatedAt: now() } : item,
          ),
        }));
      },
      deleteAssignment(id) {
        setState((current) => ({
          ...current,
          assignments: current.assignments.filter((item) => item.id !== id),
        }));
      },
      createProject(input) {
        const project: AcademicProject = {
          ...input,
          id: eduworkspaceIdentifier('project'),
          milestones: input.milestones ?? [],
          updatedAt: now(),
          isSample: true,
        };
        setState((current) => ({ ...current, projects: [project, ...current.projects] }));
        addActivity({
          type: 'Project',
          title: 'Created an academic project',
          detail: project.title,
          href: `/dashboard/workspace/projects?project=${project.id}`,
        });
        return project;
      },
      updateProject(project) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((item) =>
            item.id === project.id ? { ...project, updatedAt: now() } : item,
          ),
        }));
      },
      deleteProject(id) {
        setState((current) => ({
          ...current,
          projects: current.projects.filter((item) => item.id !== id),
          tasks: current.tasks.map((task) =>
            task.projectId === id ? { ...task, projectId: undefined } : task,
          ),
          documents: current.documents.map((document) =>
            document.projectId === id ? { ...document, projectId: undefined } : document,
          ),
          notes: current.notes.map((note) =>
            note.projectId === id ? { ...note, projectId: undefined } : note,
          ),
          resources: current.resources.map((resource) =>
            resource.projectId === id ? { ...resource, projectId: undefined } : resource,
          ),
          events: current.events.map((event) =>
            event.associatedProjectId === id ? { ...event, associatedProjectId: undefined } : event,
          ),
        }));
      },
      addMilestone(projectId, title, dueDate) {
        const clean = title.trim();
        if (!clean) return;
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? {
                  ...project,
                  milestones: [
                    ...project.milestones,
                    {
                      id: eduworkspaceIdentifier('milestone'),
                      title: clean,
                      dueDate,
                      done: false,
                    },
                  ],
                  updatedAt: now(),
                }
              : project,
          ),
        }));
      },
      toggleMilestone(projectId, milestoneId) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? {
                  ...project,
                  milestones: project.milestones.map((milestone) =>
                    milestone.id === milestoneId
                      ? { ...milestone, done: !milestone.done }
                      : milestone,
                  ),
                  updatedAt: now(),
                }
              : project,
          ),
        }));
      },
      removeMilestone(projectId, milestoneId) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? {
                  ...project,
                  milestones: project.milestones.filter((item) => item.id !== milestoneId),
                  updatedAt: now(),
                }
              : project,
          ),
        }));
      },
      createEvent(input) {
        const timestamp = now();
        const event: CalendarEvent = {
          ...input,
          id: eduworkspaceIdentifier('event'),
          createdAt: timestamp,
          updatedAt: timestamp,
          isSample: true,
        };
        setState((current) => ({ ...current, events: [event, ...current.events] }));
        addActivity({
          type: 'Calendar',
          title: 'Scheduled an academic event',
          detail: event.title,
          href: '/dashboard/workspace/calendar',
        });
        return event;
      },
      updateEvent(event) {
        setState((current) => ({
          ...current,
          events: current.events.map((item) =>
            item.id === event.id ? { ...event, updatedAt: now() } : item,
          ),
        }));
      },
      deleteEvent(id) {
        setState((current) => ({
          ...current,
          events: current.events.filter((item) => item.id !== id),
        }));
      },
      createResource(input) {
        const resource: ResourceFile = {
          ...input,
          id: eduworkspaceIdentifier('resource'),
          uploadedAt: now(),
          isSample: true,
        };
        setState((current) => ({ ...current, resources: [resource, ...current.resources] }));
        addActivity({
          type: 'Resource',
          title: 'Added a local resource',
          detail: resource.name,
          href: '/dashboard/workspace/library',
        });
        return resource;
      },
      updateResource(resource) {
        setState((current) => ({
          ...current,
          resources: current.resources.map((item) => (item.id === resource.id ? resource : item)),
        }));
      },
      deleteResource(id) {
        setState((current) => ({
          ...current,
          resources: current.resources.filter((item) => item.id !== id),
        }));
      },
      moveResource(id, folderId) {
        setState((current) => ({
          ...current,
          resources: current.resources.map((item) =>
            item.id === id ? { ...item, folderId } : item,
          ),
        }));
      },
      resetSample() {
        setState(initialEduWorkspaceState());
      },
    };
  }, [ready, state]);

  return <EduWorkspaceContext.Provider value={value}>{children}</EduWorkspaceContext.Provider>;
}

export function useEduWorkspace() {
  const context = useContext(EduWorkspaceContext);
  if (!context) throw new Error('EduWorkspace pages require the EduWorkspaceProvider.');
  return context;
}
