'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Circle,
  ExternalLink,
  FolderKanban,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button, Input, Select, Textarea } from '@edupilot/ui';
import { Chip, Panel, ProgressBar, SectionHeader } from '@/components/dashboard/primitives';
import {
  EduWorkspaceAssistantPanel,
  EduWorkspaceConfirm,
  EduWorkspaceDialog,
  EduWorkspaceEmpty,
  EduWorkspaceLayout,
} from '@/features/eduworkspace/components/eduworkspace-shell';
import { useEduWorkspace } from '@/features/eduworkspace/eduworkspace-context';
import { addDaysIso, formatDate, priorityTone, todayIso } from '@/features/eduworkspace/utils';
import type {
  AcademicProject,
  WorkspaceProjectPriority,
  WorkspaceProjectStatus,
} from '@/types/eduworkspace';

const projectTabs = ['Overview', 'Tasks', 'Documents', 'Notes', 'Resources', 'Activity'] as const;
type ProjectTab = (typeof projectTabs)[number];
const projectCategories: AcademicProject['category'][] = [
  'Coursework',
  'Final Year Project',
  'Research',
  'Group Project',
  'SIWES',
];
const projectStatuses: WorkspaceProjectStatus[] = ['Planning', 'Active', 'Completed'];
const projectPriorities: WorkspaceProjectPriority[] = ['Low', 'Medium', 'High'];

interface ProjectFormState {
  title: string;
  description: string;
  category: AcademicProject['category'];
  startDate: string;
  endDate: string;
  objectives: string;
  status: WorkspaceProjectStatus;
  priority: WorkspaceProjectPriority;
}

function emptyProjectForm(): ProjectFormState {
  const today = todayIso();
  return {
    title: '',
    description: '',
    category: 'Coursework',
    startDate: today,
    endDate: addDaysIso(today, 30),
    objectives: '',
    status: 'Planning',
    priority: 'Medium',
  };
}

export function EduWorkspaceProjects() {
  const {
    state,
    createProject,
    updateProject,
    deleteProject,
    addMilestone,
    toggleMilestone,
    removeMilestone,
    updateDocument,
    updateNote,
    updateResource,
  } = useEduWorkspace();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProjectTab>('Overview');
  const [statusFilter, setStatusFilter] = useState<'All' | WorkspaceProjectStatus>('All');
  const [query, setQuery] = useState('');
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectForm, setProjectForm] = useState<ProjectFormState>(() => emptyProjectForm());
  const [projectError, setProjectError] = useState('');
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState(() => addDaysIso(todayIso(), 14));
  const [milestoneError, setMilestoneError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AcademicProject | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkResearchId, setLinkResearchId] = useState('');
  const [linkDatasetId, setLinkDatasetId] = useState('');
  const [linkReportId, setLinkReportId] = useState('');
  const [linkDocumentDialogOpen, setLinkDocumentDialogOpen] = useState(false);
  const [linkDocumentId, setLinkDocumentId] = useState('');
  const [linkNoteDialogOpen, setLinkNoteDialogOpen] = useState(false);
  const [linkNoteId, setLinkNoteId] = useState('');
  const [linkResourceDialogOpen, setLinkResourceDialogOpen] = useState(false);
  const [linkResourceId, setLinkResourceId] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const projectParam = params.get('project');
    if (projectParam) {
      setSelectedProjectId(projectParam);
      setActiveTab('Overview');
    }
    if (params.get('new') === '1') openCreateProject();
  }, []);

  const selectedProject =
    state.projects.find((project) => project.id === selectedProjectId) ?? null;

  const visibleProjects = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return state.projects
      .filter((project) => statusFilter === 'All' || project.status === statusFilter)
      .filter((project) =>
        !cleanQuery
          ? true
          : `${project.title} ${project.description} ${project.category}`
              .toLowerCase()
              .includes(cleanQuery),
      );
  }, [query, state.projects, statusFilter]);

  const stats = useMemo(() => {
    const today = todayIso();
    return {
      total: state.projects.length,
      active: state.projects.filter((project) => project.status === 'Active').length,
      completed: state.projects.filter((project) => project.status === 'Completed').length,
      deadlines: state.projects.filter(
        (project) => project.status !== 'Completed' && project.endDate >= today,
      ).length,
    };
  }, [state.projects]);

  function announce(message: string) {
    setStatusMessage(message);
  }

  function projectProgress(project: AcademicProject) {
    if (!project.milestones.length) return project.status === 'Completed' ? 100 : 0;
    return Math.round(
      (project.milestones.filter((milestone) => milestone.done).length /
        project.milestones.length) *
        100,
    );
  }

  function openCreateProject() {
    setEditingProjectId(null);
    setProjectForm(emptyProjectForm());
    setProjectError('');
    setProjectDialogOpen(true);
  }

  function openEditProject(project: AcademicProject) {
    setEditingProjectId(project.id);
    setProjectForm({
      title: project.title,
      description: project.description,
      category: project.category,
      startDate: project.startDate,
      endDate: project.endDate,
      objectives: project.objectives.join('\n'),
      status: project.status,
      priority: project.priority,
    });
    setProjectError('');
    setProjectDialogOpen(true);
  }

  function openIntegrationLinks(project: AcademicProject) {
    setLinkResearchId(project.researchMateProjectId ?? '');
    setLinkDatasetId(project.dataLabDatasetId ?? '');
    setLinkReportId(project.dataLabReportId ?? '');
    setLinkDialogOpen(true);
  }

  function submitProject() {
    if (!projectForm.title.trim()) {
      setProjectError('Enter a project name.');
      return;
    }
    if (!projectForm.startDate || !projectForm.endDate) {
      setProjectError('Choose start and end dates.');
      return;
    }
    if (projectForm.endDate < projectForm.startDate) {
      setProjectError('The end date must be on or after the start date.');
      return;
    }
    const payload = {
      title: projectForm.title.trim(),
      description: projectForm.description.trim(),
      category: projectForm.category,
      status: projectForm.status,
      priority: projectForm.priority,
      startDate: projectForm.startDate,
      endDate: projectForm.endDate,
      objectives: projectForm.objectives
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    };
    if (editingProjectId) {
      const existing = state.projects.find((project) => project.id === editingProjectId);
      if (!existing) return;
      updateProject({ ...existing, ...payload });
      setProjectDialogOpen(false);
      setEditingProjectId(null);
      setProjectForm(emptyProjectForm());
      announce(`Updated project "${payload.title}" in this browser preview.`);
      return;
    }
    const project = createProject(payload);
    setProjectDialogOpen(false);
    setProjectForm(emptyProjectForm());
    setSelectedProjectId(project.id);
    announce(`Created project "${project.title}" in this browser preview.`);
  }

  function handleAddMilestone() {
    if (!selectedProject) return;
    if (!milestoneTitle.trim()) {
      setMilestoneError('Enter a milestone title.');
      return;
    }
    addMilestone(selectedProject.id, milestoneTitle, milestoneDate);
    setMilestoneTitle('');
    setMilestoneError('');
    announce('Milestone added to the local project.');
  }

  function openProject(project: AcademicProject) {
    setSelectedProjectId(project.id);
    setActiveTab('Overview');
  }

  const projectEditorDialog = (
    <EduWorkspaceDialog
      open={projectDialogOpen}
      onOpenChange={(open) => {
        setProjectDialogOpen(open);
        if (!open) {
          setEditingProjectId(null);
          setProjectError('');
        }
      }}
      title={editingProjectId ? 'Edit academic project' : 'Create an academic project'}
      description="Capture the project scope, dates, objectives and priority in this local preview."
      wide
    >
      <div className="ew-form-grid ew-form-grid-2">
        <div className="ew-form-span-2">
          <label className="ew-field-label" htmlFor="project-title">
            Project name *
          </label>
          <Input
            id="project-title"
            value={projectForm.title}
            onChange={(event) => setProjectForm({ ...projectForm, title: event.target.value })}
            aria-invalid={Boolean(projectError)}
          />
        </div>
        <div className="ew-form-span-2">
          <label className="ew-field-label" htmlFor="project-description">
            Description
          </label>
          <Textarea
            id="project-description"
            rows={3}
            value={projectForm.description}
            onChange={(event) =>
              setProjectForm({ ...projectForm, description: event.target.value })
            }
          />
        </div>
        <div>
          <label className="ew-field-label" htmlFor="project-category">
            Project category
          </label>
          <Select
            id="project-category"
            value={projectForm.category}
            onChange={(event) =>
              setProjectForm({
                ...projectForm,
                category: event.target.value as AcademicProject['category'],
              })
            }
          >
            {projectCategories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </Select>
        </div>
        <div>
          <label className="ew-field-label" htmlFor="project-status">
            Status
          </label>
          <Select
            id="project-status"
            value={projectForm.status}
            onChange={(event) =>
              setProjectForm({
                ...projectForm,
                status: event.target.value as WorkspaceProjectStatus,
              })
            }
          >
            {projectStatuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </Select>
        </div>
        <div>
          <label className="ew-field-label" htmlFor="project-start">
            Start date *
          </label>
          <Input
            id="project-start"
            type="date"
            value={projectForm.startDate}
            onChange={(event) => setProjectForm({ ...projectForm, startDate: event.target.value })}
          />
        </div>
        <div>
          <label className="ew-field-label" htmlFor="project-end">
            End date *
          </label>
          <Input
            id="project-end"
            type="date"
            value={projectForm.endDate}
            onChange={(event) => setProjectForm({ ...projectForm, endDate: event.target.value })}
          />
        </div>
        <div className="ew-form-span-2">
          <label className="ew-field-label" htmlFor="project-objectives">
            Objectives (one per line)
          </label>
          <Textarea
            id="project-objectives"
            rows={4}
            value={projectForm.objectives}
            onChange={(event) => setProjectForm({ ...projectForm, objectives: event.target.value })}
            placeholder={'Clarify the research question\nComplete the literature review'}
          />
        </div>
        <div>
          <label className="ew-field-label" htmlFor="project-priority">
            Priority
          </label>
          <Select
            id="project-priority"
            value={projectForm.priority}
            onChange={(event) =>
              setProjectForm({
                ...projectForm,
                priority: event.target.value as WorkspaceProjectPriority,
              })
            }
          >
            {projectPriorities.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </Select>
        </div>
      </div>
      {projectError && <p className="ew-error-text">{projectError}</p>}
      <div className="ew-dialog-actions">
        <Button variant="secondary" onClick={() => setProjectDialogOpen(false)}>
          Cancel
        </Button>
        <Button onClick={submitProject}>
          {editingProjectId ? 'Save project' : 'Create project'}
        </Button>
      </div>
    </EduWorkspaceDialog>
  );

  if (selectedProject) {
    const projectTasks = state.tasks.filter((task) => task.projectId === selectedProject.id);
    const projectDocuments = state.documents.filter(
      (document) => document.projectId === selectedProject.id,
    );
    const projectNotes = state.notes.filter(
      (note) => note.projectId === selectedProject.id && !note.deleted,
    );
    const projectResources = state.resources.filter(
      (resource) => resource.projectId === selectedProject.id,
    );
    const projectEvents = state.events.filter(
      (event) => event.associatedProjectId === selectedProject.id,
    );
    const availableDocuments = state.documents.filter(
      (document) => !document.projectId && !document.archived,
    );
    const availableNotes = state.notes.filter(
      (note) => !note.projectId && !note.deleted && !note.archived,
    );
    const availableResources = state.resources.filter(
      (resource) => !resource.projectId && !resource.archived,
    );
    const progress = projectProgress(selectedProject);

    return (
      <EduWorkspaceLayout
        eyebrow="EDUWORKSPACE - ACADEMIC PROJECT"
        title={selectedProject.title}
        description={selectedProject.description}
        breadcrumb={selectedProject.title}
        hideSubnav
        actions={
          <>
            <Button variant="secondary" onClick={() => setSelectedProjectId(null)}>
              <ArrowLeft size={15} aria-hidden="true" />
              All projects
            </Button>
            <Button variant="secondary" onClick={() => openEditProject(selectedProject)}>
              <Pencil size={15} aria-hidden="true" />
              Edit project
            </Button>
            <Button variant="secondary" onClick={() => openIntegrationLinks(selectedProject)}>
              Integration links
            </Button>
            <Button variant="destructive" onClick={() => setDeleteTarget(selectedProject)}>
              <Trash2 size={15} aria-hidden="true" />
              Delete
            </Button>
          </>
        }
      >
        {statusMessage && (
          <p className="ew-status-note" role="status">
            {statusMessage}
          </p>
        )}

        <Panel className="ew-project-summary">
          <div>
            <div className="ew-chip-row">
              <Chip tone="blue">{selectedProject.category}</Chip>
              <Chip
                tone={
                  selectedProject.status === 'Completed'
                    ? 'green'
                    : selectedProject.status === 'Active'
                      ? 'blue'
                      : 'neutral'
                }
              >
                {selectedProject.status}
              </Chip>
              <Chip tone={priorityTone(selectedProject.priority)}>
                {selectedProject.priority} priority
              </Chip>
            </div>
            <p>{selectedProject.description}</p>
          </div>
          <div className="ew-project-progress-block">
            <span>Milestone progress</span>
            <strong>{progress}%</strong>
            <ProgressBar value={progress} label={`${selectedProject.title} milestone progress`} />
            <small>
              {formatDate(selectedProject.startDate)} to {formatDate(selectedProject.endDate)}
            </small>
          </div>
        </Panel>

        <div className="ew-category-row" role="tablist" aria-label="Project workspace tabs">
          {projectTabs.map((tab) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              key={tab}
              className={activeTab === tab ? 'ew-pill-active' : ''}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'Overview' && (
          <div className="ew-project-overview-grid">
            <Panel>
              <SectionHeader
                title="Objectives"
                description="What this project is working towards."
              />
              {selectedProject.objectives.length ? (
                <ul className="ew-bullet-list">
                  {selectedProject.objectives.map((objective) => (
                    <li key={objective}>{objective}</li>
                  ))}
                </ul>
              ) : (
                <p className="ew-inline-note">No objectives added yet.</p>
              )}
              <SectionHeader
                title="Upcoming deadlines"
                description="Project events and open tasks."
              />
              <ul className="ew-compact-list">
                {projectEvents.slice(0, 3).map((event) => (
                  <li key={event.id}>
                    <div>
                      <strong>{event.title}</strong>
                      <span>
                        {formatDate(event.startDate)} - {event.startTime}
                      </span>
                    </div>
                    <Chip tone="violet">{event.category}</Chip>
                  </li>
                ))}
                {projectTasks
                  .filter((task) => task.status !== 'Completed')
                  .slice(0, 3)
                  .map((task) => (
                    <li key={task.id}>
                      <div>
                        <strong>{task.title}</strong>
                        <span>Due {formatDate(task.dueDate)}</span>
                      </div>
                      <Chip tone={priorityTone(task.priority)}>{task.priority}</Chip>
                    </li>
                  ))}
              </ul>
              {projectEvents.length === 0 &&
                projectTasks.filter((task) => task.status !== 'Completed').length === 0 && (
                  <p className="ew-inline-note">No upcoming deadlines linked to this project.</p>
                )}
            </Panel>
            <Panel>
              <SectionHeader
                title="Milestones"
                description="Toggle completion to update project progress."
              />
              <div className="ew-milestone-list">
                {selectedProject.milestones.map((milestone) => (
                  <div className="ew-milestone-item" key={milestone.id}>
                    <button
                      type="button"
                      className="ew-milestone-toggle"
                      aria-label={`${milestone.done ? 'Reopen' : 'Complete'} milestone ${milestone.title}`}
                      aria-pressed={milestone.done}
                      onClick={() => {
                        toggleMilestone(selectedProject.id, milestone.id);
                        announce(`Milestone "${milestone.title}" updated.`);
                      }}
                    >
                      {milestone.done ? (
                        <CheckCircle2 size={14} aria-hidden="true" />
                      ) : (
                        <Circle size={14} aria-hidden="true" />
                      )}
                    </button>
                    <div>
                      <strong>{milestone.title}</strong>
                      <span>Due {formatDate(milestone.dueDate)}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove milestone ${milestone.title}`}
                      onClick={() => {
                        removeMilestone(selectedProject.id, milestone.id);
                        announce('Milestone removed from the local project.');
                      }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </div>
                ))}
                {selectedProject.milestones.length === 0 && (
                  <p className="ew-inline-note">No milestones yet.</p>
                )}
              </div>
              <div className="ew-milestone-form">
                <div>
                  <label className="ew-field-label" htmlFor="milestone-title">
                    New milestone
                  </label>
                  <Input
                    id="milestone-title"
                    value={milestoneTitle}
                    onChange={(event) => setMilestoneTitle(event.target.value)}
                    placeholder="e.g. Draft reviewed"
                  />
                </div>
                <div>
                  <label className="ew-field-label" htmlFor="milestone-date">
                    Due date
                  </label>
                  <Input
                    id="milestone-date"
                    type="date"
                    value={milestoneDate}
                    onChange={(event) => setMilestoneDate(event.target.value)}
                  />
                </div>
                <Button onClick={handleAddMilestone}>
                  <Plus size={14} aria-hidden="true" />
                  Add milestone
                </Button>
              </div>
              {milestoneError && <p className="ew-error-text">{milestoneError}</p>}
              <div className="ew-integration-box">
                <strong>Cross-module links</strong>
                <p>
                  References to other EduPilot modules stay as identifiers; EduWorkspace does not
                  duplicate their records.
                </p>
                <div className="ew-inline-actions">
                  {selectedProject.researchMateProjectId && (
                    <Link className="d-text-link" href="/dashboard/researchmate">
                      ResearchMate: {selectedProject.researchMateProjectId}{' '}
                      <ExternalLink size={13} />
                    </Link>
                  )}
                  {selectedProject.dataLabDatasetId && (
                    <Link
                      className="d-text-link"
                      href={`/dashboard/datalab/datasets/${selectedProject.dataLabDatasetId}`}
                    >
                      DataLab dataset: {selectedProject.dataLabDatasetId} <ExternalLink size={13} />
                    </Link>
                  )}
                  {selectedProject.dataLabReportId && (
                    <Link className="d-text-link" href="/dashboard/datalab/reports">
                      DataLab report: {selectedProject.dataLabReportId} <ExternalLink size={13} />
                    </Link>
                  )}
                  {!selectedProject.researchMateProjectId && !selectedProject.dataLabDatasetId && (
                    <span className="ew-inline-note">
                      No module links attached yet. Use Integration links to attach an identifier.
                    </span>
                  )}
                </div>
              </div>
            </Panel>
            <EduWorkspaceAssistantPanel
              title="Project AI Assistant"
              contextLabel={`${selectedProject.title} (${projectTasks.length} tasks, ${progress}% milestones)`}
              suggestions={[
                'Organize my project milestones',
                'Create a project study plan',
                'Summarize project progress',
                'Help prioritize project deadlines',
              ]}
            />
          </div>
        )}

        {activeTab === 'Tasks' && (
          <Panel>
            <SectionHeader title="Project tasks" description="Tasks associated with this project.">
              <Button asChild size="small">
                <Link href={`/dashboard/workspace/tasks?new=1&project=${selectedProject.id}`}>
                  Add task
                </Link>
              </Button>
            </SectionHeader>
            {projectTasks.length ? (
              <div className="ew-table-wrap">
                <table className="ew-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Priority</th>
                      <th>Due date</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projectTasks.map((task) => (
                      <tr key={task.id}>
                        <td>
                          <strong>{task.title}</strong>
                        </td>
                        <td>
                          <Chip tone={priorityTone(task.priority)}>{task.priority}</Chip>
                        </td>
                        <td>{formatDate(task.dueDate)}</td>
                        <td>
                          <Chip>{task.status}</Chip>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EduWorkspaceEmpty
                title="No project tasks yet"
                description="Create a task and choose this project as its associated project."
              />
            )}
          </Panel>
        )}

        {activeTab === 'Documents' && (
          <Panel>
            <SectionHeader
              title="Project documents"
              description="EduWorkspace documents linked by project id."
            >
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  setLinkDocumentId(availableDocuments[0]?.id ?? '');
                  setLinkDocumentDialogOpen(true);
                }}
              >
                <Plus size={14} aria-hidden="true" />
                Link document
              </Button>
            </SectionHeader>
            {projectDocuments.length ? (
              <ul className="ew-compact-list">
                {projectDocuments.map((document) => (
                  <li key={document.id}>
                    <div>
                      <strong>{document.title}</strong>
                      <span>
                        {document.type} - {formatDate(document.updatedAt)}
                      </span>
                    </div>
                    <Button asChild variant="secondary" size="small">
                      <Link href={`/dashboard/workspace/documents/${document.id}`}>Open</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <EduWorkspaceEmpty
                title="No project documents"
                description="Documents linked to this project in the sample workspace appear here."
              />
            )}
          </Panel>
        )}

        {activeTab === 'Notes' && (
          <Panel>
            <SectionHeader title="Project notes" description="Notes linked to this project.">
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  setLinkNoteId(availableNotes[0]?.id ?? '');
                  setLinkNoteDialogOpen(true);
                }}
              >
                <Plus size={14} aria-hidden="true" />
                Link note
              </Button>
            </SectionHeader>
            {projectNotes.length ? (
              <ul className="ew-compact-list">
                {projectNotes.map((note) => (
                  <li key={note.id}>
                    <div>
                      <strong>{note.title}</strong>
                      <span>
                        {note.category} - {formatDate(note.updatedAt)}
                      </span>
                    </div>
                    <Button asChild variant="secondary" size="small">
                      <Link href="/dashboard/workspace/notes">Open notes</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <EduWorkspaceEmpty
                title="No project notes"
                description="Create a note in the Notes workspace and link it to this project when backend support is available."
              />
            )}
          </Panel>
        )}

        {activeTab === 'Resources' && (
          <Panel>
            <SectionHeader
              title="Project resources"
              description="Files and learning materials linked to this project."
            >
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  setLinkResourceId(availableResources[0]?.id ?? '');
                  setLinkResourceDialogOpen(true);
                }}
              >
                <Plus size={14} aria-hidden="true" />
                Link resource
              </Button>
            </SectionHeader>
            {projectResources.length ? (
              <ul className="ew-compact-list">
                {projectResources.map((resource) => (
                  <li key={resource.id}>
                    <div>
                      <strong>{resource.name}</strong>
                      <span>
                        {resource.fileType} - {formatDate(resource.uploadedAt)}
                      </span>
                    </div>
                    <Button asChild variant="secondary" size="small">
                      <Link href="/dashboard/workspace/library">Open library</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <EduWorkspaceEmpty
                title="No project resources"
                description="Add a resource in the File and Resource Library and associate it with this project."
              />
            )}
          </Panel>
        )}

        {activeTab === 'Activity' && (
          <Panel>
            <SectionHeader
              title="Project activity"
              description="Chronological sample activity and linked item updates."
            />
            <ol className="ew-activity-list">
              {state.activity
                .filter(
                  (activity) =>
                    activity.detail.includes(selectedProject.title) ||
                    activity.href.includes(selectedProject.id),
                )
                .map((activity) => (
                  <li key={activity.id}>
                    <span className="ew-activity-dot" />
                    <div>
                      <strong>{activity.title}</strong>
                      <span>{activity.detail}</span>
                      <small>{formatDate(activity.createdAt)}</small>
                    </div>
                  </li>
                ))}
              {projectTasks.map((task) => (
                <li key={`task-${task.id}`}>
                  <span className="ew-activity-dot" />
                  <div>
                    <strong>
                      {task.status === 'Completed'
                        ? 'Completed a project task'
                        : 'Updated a project task'}
                    </strong>
                    <span>{task.title}</span>
                    <small>{formatDate(task.updatedAt)}</small>
                  </div>
                </li>
              ))}
              {projectDocuments.map((document) => (
                <li key={`doc-${document.id}`}>
                  <span className="ew-activity-dot" />
                  <div>
                    <strong>Linked document</strong>
                    <span>{document.title}</span>
                    <small>{formatDate(document.updatedAt)}</small>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        )}

        <EduWorkspaceDialog
          open={linkDialogOpen}
          onOpenChange={setLinkDialogOpen}
          title="Cross-module integration links"
          description="Store reference identifiers only. No ResearchMate or DataLab records are duplicated or fetched in preview mode."
        >
          <div className="ew-form-grid">
            <label className="ew-field-label" htmlFor="link-research">
              ResearchMate project reference
            </label>
            <Input
              id="link-research"
              value={linkResearchId}
              onChange={(event) => setLinkResearchId(event.target.value)}
              placeholder="e.g. research-project-01"
            />
            <label className="ew-field-label" htmlFor="link-dataset">
              DataLab dataset reference
            </label>
            <Input
              id="link-dataset"
              value={linkDatasetId}
              onChange={(event) => setLinkDatasetId(event.target.value)}
              placeholder="e.g. dataset-performance"
            />
            <label className="ew-field-label" htmlFor="link-report">
              DataLab report reference
            </label>
            <Input
              id="link-report"
              value={linkReportId}
              onChange={(event) => setLinkReportId(event.target.value)}
              placeholder="e.g. report-01"
            />
          </div>
          <p className="ew-inline-note">
            References must be authorised by the owning module in a connected backend. These fields
            only save local preview metadata.
          </p>
          <div className="ew-dialog-actions">
            <Button variant="secondary" onClick={() => setLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                updateProject({
                  ...selectedProject,
                  researchMateProjectId: linkResearchId.trim() || undefined,
                  dataLabDatasetId: linkDatasetId.trim() || undefined,
                  dataLabReportId: linkReportId.trim() || undefined,
                });
                setLinkDialogOpen(false);
                announce('Integration reference identifiers saved in this browser preview.');
              }}
            >
              Save references
            </Button>
          </div>
        </EduWorkspaceDialog>

        {projectEditorDialog}

        <EduWorkspaceDialog
          open={linkDocumentDialogOpen}
          onOpenChange={setLinkDocumentDialogOpen}
          title="Link an existing document"
          description="Assign an unlinked EduWorkspace document to this project. This updates local preview metadata only."
        >
          {availableDocuments.length ? (
            <>
              <div className="ew-form-grid">
                <label className="ew-field-label" htmlFor="link-document">
                  Document
                </label>
                <Select
                  id="link-document"
                  value={linkDocumentId}
                  onChange={(event) => setLinkDocumentId(event.target.value)}
                >
                  {availableDocuments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="ew-dialog-actions">
                <Button variant="secondary" onClick={() => setLinkDocumentDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={!linkDocumentId}
                  onClick={() => {
                    const target = availableDocuments.find((item) => item.id === linkDocumentId);
                    if (!target) return;
                    updateDocument({ ...target, projectId: selectedProject.id });
                    setLinkDocumentDialogOpen(false);
                    announce(
                      `Linked document "${target.title}" to this project in the browser preview.`,
                    );
                  }}
                >
                  Link document
                </Button>
              </div>
            </>
          ) : (
            <p className="ew-inline-note">
              No unlinked sample documents are available. Create a document in My Documents first.
            </p>
          )}
        </EduWorkspaceDialog>

        <EduWorkspaceDialog
          open={linkNoteDialogOpen}
          onOpenChange={setLinkNoteDialogOpen}
          title="Link an existing note"
          description="Assign an unlinked EduWorkspace note to this project. This updates local preview metadata only."
        >
          {availableNotes.length ? (
            <>
              <div className="ew-form-grid">
                <label className="ew-field-label" htmlFor="link-note">
                  Note
                </label>
                <Select
                  id="link-note"
                  value={linkNoteId}
                  onChange={(event) => setLinkNoteId(event.target.value)}
                >
                  {availableNotes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="ew-dialog-actions">
                <Button variant="secondary" onClick={() => setLinkNoteDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={!linkNoteId}
                  onClick={() => {
                    const target = availableNotes.find((item) => item.id === linkNoteId);
                    if (!target) return;
                    updateNote({ ...target, projectId: selectedProject.id });
                    setLinkNoteDialogOpen(false);
                    announce(
                      `Linked note "${target.title}" to this project in the browser preview.`,
                    );
                  }}
                >
                  Link note
                </Button>
              </div>
            </>
          ) : (
            <p className="ew-inline-note">
              No unlinked sample notes are available. Create a note in Notes first.
            </p>
          )}
        </EduWorkspaceDialog>

        <EduWorkspaceDialog
          open={linkResourceDialogOpen}
          onOpenChange={setLinkResourceDialogOpen}
          title="Link an existing resource"
          description="Assign an unlinked file or resource to this project. This updates local preview metadata only."
        >
          {availableResources.length ? (
            <>
              <div className="ew-form-grid">
                <label className="ew-field-label" htmlFor="link-resource">
                  Resource
                </label>
                <Select
                  id="link-resource"
                  value={linkResourceId}
                  onChange={(event) => setLinkResourceId(event.target.value)}
                >
                  {availableResources.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="ew-dialog-actions">
                <Button variant="secondary" onClick={() => setLinkResourceDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={!linkResourceId}
                  onClick={() => {
                    const target = availableResources.find((item) => item.id === linkResourceId);
                    if (!target) return;
                    updateResource({ ...target, projectId: selectedProject.id });
                    setLinkResourceDialogOpen(false);
                    announce(
                      `Linked resource "${target.name}" to this project in the browser preview.`,
                    );
                  }}
                >
                  Link resource
                </Button>
              </div>
            </>
          ) : (
            <p className="ew-inline-note">
              No unlinked sample resources are available. Upload a resource in the library first.
            </p>
          )}
        </EduWorkspaceDialog>

        <EduWorkspaceConfirm
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Delete this project?"
          description={`"${selectedProject.title}" will be removed from this browser preview. Linked items stay in their libraries but become unassigned.`}
          confirmLabel="Delete project"
          onConfirm={() => {
            deleteProject(selectedProject.id);
            setSelectedProjectId(null);
            announce(`Deleted project "${selectedProject.title}".`);
          }}
        />
      </EduWorkspaceLayout>
    );
  }

  return (
    <EduWorkspaceLayout
      title="Academic Projects"
      description="Organise coursework, group work, research activities and placement documentation across projects."
      breadcrumb="Academic Projects"
      actions={
        <Button onClick={openCreateProject}>
          <Plus size={15} aria-hidden="true" />
          Create Project
        </Button>
      }
    >
      {statusMessage && (
        <p className="ew-status-note" role="status">
          {statusMessage}
        </p>
      )}

      <section className="ew-stat-grid" aria-label="Project overview">
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <FolderKanban size={18} />
          </span>
          <div>
            <span>Total Projects</span>
            <strong>{stats.total}</strong>
            <small>Sample academic projects</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Circle size={18} />
          </span>
          <div>
            <span>Active Projects</span>
            <strong>{stats.active}</strong>
            <small>Currently in progress</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <span>Completed Projects</span>
            <strong>{stats.completed}</strong>
            <small>Finished sample projects</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <CalendarClock size={18} />
          </span>
          <div>
            <span>Upcoming Deadlines</span>
            <strong>{stats.deadlines}</strong>
            <small>Project end dates ahead</small>
          </div>
        </div>
      </section>

      <Panel>
        <div className="ew-project-toolbar">
          <div className="ew-search-field">
            <Input
              aria-label="Search projects"
              placeholder="Search projects"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <Select
            aria-label="Filter project status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          >
            <option value="All">All statuses</option>
            {projectStatuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </Select>
        </div>
        {visibleProjects.length === 0 ? (
          <EduWorkspaceEmpty
            title="No projects match this view"
            description="Try another filter or create a project."
            action={<Button onClick={openCreateProject}>Create project</Button>}
          />
        ) : (
          <div className="ew-project-grid">
            {visibleProjects.map((project) => {
              const taskCount = state.tasks.filter((task) => task.projectId === project.id).length;
              const progress = projectProgress(project);
              return (
                <article className="ew-project-card" key={project.id}>
                  <div className="ew-project-card-top">
                    <Chip
                      tone={
                        project.status === 'Completed'
                          ? 'green'
                          : project.status === 'Active'
                            ? 'blue'
                            : 'neutral'
                      }
                    >
                      {project.status}
                    </Chip>
                    <Chip tone={priorityTone(project.priority)}>{project.priority}</Chip>
                  </div>
                  <h3>{project.title}</h3>
                  <span className="ew-assignment-course">{project.category}</span>
                  <p>{project.description}</p>
                  <div className="ew-project-progress-line">
                    <span>Progress</span>
                    <strong>{progress}%</strong>
                  </div>
                  <ProgressBar value={progress} label={`${project.title} progress`} />
                  <dl className="ew-assignment-meta">
                    <div>
                      <dt>Start</dt>
                      <dd>{formatDate(project.startDate)}</dd>
                    </div>
                    <div>
                      <dt>Deadline</dt>
                      <dd>{formatDate(project.endDate)}</dd>
                    </div>
                    <div>
                      <dt>Tasks</dt>
                      <dd>{taskCount} linked</dd>
                    </div>
                    <div>
                      <dt>Updated</dt>
                      <dd>{formatDate(project.updatedAt)}</dd>
                    </div>
                  </dl>
                  <div className="ew-project-card-actions">
                    <Button onClick={() => openProject(project)}>Open workspace</Button>
                    <Button
                      variant="ghost"
                      size="small"
                      aria-label={`Delete ${project.title}`}
                      onClick={() => setDeleteTarget(project)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Panel>

      {projectEditorDialog}

      <EduWorkspaceConfirm
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this project?"
        description={
          deleteTarget ? `"${deleteTarget.title}" will be removed from this browser preview.` : ''
        }
        confirmLabel="Delete project"
        onConfirm={() => {
          if (deleteTarget) {
            deleteProject(deleteTarget.id);
            announce(`Deleted project "${deleteTarget.title}".`);
          }
        }}
      />
    </EduWorkspaceLayout>
  );
}
