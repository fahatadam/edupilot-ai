export type WorkspaceDocumentType =
  | 'Blank Document'
  | 'Academic Assignment'
  | 'Research Paper'
  | 'Project Report'
  | 'Meeting Notes'
  | 'SIWES Report'
  | 'Study Notes';

export type WorkspaceTaskStatus = 'To Do' | 'In Progress' | 'Completed';
export type WorkspaceTaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type WorkspaceTaskCategory =
  'Academic Course' | 'Assignment' | 'Research Project' | 'Personal' | 'Study Session' | 'Other';
export type AssignmentSubmissionStatus = 'Not Started' | 'In Progress' | 'Submitted' | 'Graded';
export type WorkspaceProjectStatus = 'Planning' | 'Active' | 'Completed';
export type WorkspaceProjectPriority = 'Low' | 'Medium' | 'High';
export type CalendarEventCategory =
  | 'Assignment Deadline'
  | 'Examination'
  | 'Study Session'
  | 'Project Deadline'
  | 'Academic Meeting'
  | 'Personal';
export type ResourceFileType =
  'PDF' | 'DOCX' | 'PPTX' | 'XLSX' | 'CSV' | 'PNG' | 'JPG' | 'TXT' | 'OTHER';

export interface WorkspaceFolder {
  id: string;
  name: string;
  createdAt: string;
  isSample: true;
}

export interface WorkspaceDocument {
  id: string;
  title: string;
  type: WorkspaceDocumentType;
  folderId: string | null;
  owner: 'Preview student' | 'Shared with me';
  status: 'Draft' | 'In review' | 'Completed' | 'Shared';
  content: string;
  starred: boolean;
  archived: boolean;
  shared: boolean;
  projectId?: string;
  createdAt: string;
  updatedAt: string;
  isSample: true;
}

export interface WorkspaceNote {
  id: string;
  title: string;
  content: string;
  category:
    | 'Lecture Notes'
    | 'Research Notes'
    | 'Personal Notes'
    | 'Study Notes'
    | 'Project Notes'
    | 'Important Ideas';
  tags: string[];
  pinned: boolean;
  archived: boolean;
  deleted: boolean;
  projectId?: string;
  createdAt: string;
  updatedAt: string;
  isSample: true;
}

export interface WorkspaceTask {
  id: string;
  title: string;
  description: string;
  category: WorkspaceTaskCategory;
  priority: WorkspaceTaskPriority;
  dueDate: string;
  dueTime?: string;
  projectId?: string;
  assignmentId?: string;
  reminder: string;
  status: WorkspaceTaskStatus;
  createdAt: string;
  updatedAt: string;
  isSample: true;
}

export interface AcademicAssignment {
  id: string;
  title: string;
  course: string;
  lecturer: string;
  description: string;
  deadline: string;
  submissionStatus: AssignmentSubmissionStatus;
  associatedDocumentId?: string;
  priority: WorkspaceTaskPriority;
  projectId?: string;
  updatedAt: string;
  isSample: true;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  dueDate: string;
  done: boolean;
}

export interface AcademicProject {
  id: string;
  title: string;
  description: string;
  category: 'Coursework' | 'Final Year Project' | 'Research' | 'Group Project' | 'SIWES';
  status: WorkspaceProjectStatus;
  priority: WorkspaceProjectPriority;
  startDate: string;
  endDate: string;
  objectives: string[];
  milestones: ProjectMilestone[];
  researchMateProjectId?: string;
  dataLabDatasetId?: string;
  dataLabReportId?: string;
  updatedAt: string;
  isSample: true;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  category: CalendarEventCategory;
  startDate: string;
  endDate?: string;
  startTime: string;
  endTime: string;
  reminder: string;
  associatedTaskId?: string;
  associatedProjectId?: string;
  studyGoal?: string;
  subject?: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
  isSample: true;
}

export interface ResourceFile {
  id: string;
  name: string;
  fileType: ResourceFileType;
  sizeBytes: number;
  folderId: string | null;
  uploadedAt: string;
  owner: 'Preview student' | 'Shared with me';
  starred: boolean;
  archived: boolean;
  shared: boolean;
  previewKind: 'pdf' | 'image' | 'text' | 'spreadsheet' | 'none';
  content?: string;
  projectId?: string;
  sourceModule?: 'EduWorkspace' | 'ResearchMate' | 'DataLab';
  isSample: true;
}

export interface WorkspaceActivity {
  id: string;
  type: 'Document' | 'Note' | 'Task' | 'Project' | 'Resource' | 'Calendar';
  title: string;
  detail: string;
  createdAt: string;
  href: string;
}

export interface EduWorkspaceState {
  folders: WorkspaceFolder[];
  documents: WorkspaceDocument[];
  notes: WorkspaceNote[];
  tasks: WorkspaceTask[];
  assignments: AcademicAssignment[];
  projects: AcademicProject[];
  events: CalendarEvent[];
  resources: ResourceFile[];
  activity: WorkspaceActivity[];
}
