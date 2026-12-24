import type {
  AcademicAssignment,
  AcademicProject,
  CalendarEvent,
  ResourceFile,
  WorkspaceDocument,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceTask,
} from '@/types/eduworkspace';

export const EDUWORKSPACE_ENDPOINTS = {
  folders: '/v1/eduworkspace/folders',
  folder: (id: string) => `/v1/eduworkspace/folders/${encodeURIComponent(id)}`,
  documents: '/v1/eduworkspace/documents',
  document: (id: string) => `/v1/eduworkspace/documents/${encodeURIComponent(id)}`,
  documentExport: (id: string, format: 'pdf' | 'docx' | 'txt') =>
    `/v1/eduworkspace/documents/${encodeURIComponent(id)}/export?format=${format}`,
  notes: '/v1/eduworkspace/notes',
  note: (id: string) => `/v1/eduworkspace/notes/${encodeURIComponent(id)}`,
  tasks: '/v1/eduworkspace/tasks',
  task: (id: string) => `/v1/eduworkspace/tasks/${encodeURIComponent(id)}`,
  assignments: '/v1/eduworkspace/assignments',
  assignment: (id: string) => `/v1/eduworkspace/assignments/${encodeURIComponent(id)}`,
  projects: '/v1/eduworkspace/projects',
  project: (id: string) => `/v1/eduworkspace/projects/${encodeURIComponent(id)}`,
  events: '/v1/eduworkspace/calendar/events',
  event: (id: string) => `/v1/eduworkspace/calendar/events/${encodeURIComponent(id)}`,
  resources: '/v1/eduworkspace/resources',
  resource: (id: string) => `/v1/eduworkspace/resources/${encodeURIComponent(id)}`,
  assistant: '/v1/eduworkspace/assistant',
} as const;

export interface EduWorkspaceService {
  listFolders(): Promise<WorkspaceFolder[]>;
  createFolder(name: string): Promise<WorkspaceFolder>;
  updateFolder(folder: WorkspaceFolder): Promise<WorkspaceFolder>;
  deleteFolder(id: string): Promise<void>;
  listDocuments(): Promise<WorkspaceDocument[]>;
  saveDocument(document: WorkspaceDocument): Promise<WorkspaceDocument>;
  deleteDocument(id: string): Promise<void>;
  listNotes(): Promise<WorkspaceNote[]>;
  saveNote(note: WorkspaceNote): Promise<WorkspaceNote>;
  deleteNote(id: string): Promise<void>;
  listTasks(): Promise<WorkspaceTask[]>;
  saveTask(task: WorkspaceTask): Promise<WorkspaceTask>;
  deleteTask(id: string): Promise<void>;
  listAssignments(): Promise<AcademicAssignment[]>;
  saveAssignment(assignment: AcademicAssignment): Promise<AcademicAssignment>;
  listProjects(): Promise<AcademicProject[]>;
  saveProject(project: AcademicProject): Promise<AcademicProject>;
  listEvents(): Promise<CalendarEvent[]>;
  saveEvent(event: CalendarEvent): Promise<CalendarEvent>;
  listResources(): Promise<ResourceFile[]>;
  uploadResource(
    file: File,
    metadata: Pick<ResourceFile, 'folderId' | 'previewKind' | 'projectId'>,
  ): Promise<ResourceFile>;
}

/**
 * Future NestJS transport boundary for EduWorkspace.
 *
 * Preview mode keeps fictional sample records in EduWorkspaceProvider and
 * stores edits in localStorage only. A connected implementation can satisfy
 * this interface through the existing authenticated session gateway without
 * changing presentation components.
 *
 * Cross-module references (ResearchMate project ids, DataLab dataset/report
 * ids) are identifiers only. EduWorkspace must not duplicate those records or
 * bypass their authorization boundaries.
 */
