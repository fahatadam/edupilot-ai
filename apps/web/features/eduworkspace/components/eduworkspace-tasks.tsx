'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Edit3,
  LayoutGrid,
  ListChecks,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button, Input, Select, Textarea } from '@edupilot/ui';
import { Chip, Panel, SectionHeader } from '@/components/dashboard/primitives';
import {
  EduWorkspaceConfirm,
  EduWorkspaceDialog,
  EduWorkspaceEmpty,
  EduWorkspaceLayout,
} from '@/features/eduworkspace/components/eduworkspace-shell';
import { useEduWorkspace } from '@/features/eduworkspace/eduworkspace-context';
import {
  addDaysIso,
  formatDate,
  isDueToday,
  isOverdue,
  priorityTone,
  todayIso,
} from '@/features/eduworkspace/utils';
import type {
  AcademicAssignment,
  AssignmentSubmissionStatus,
  WorkspaceTask,
  WorkspaceTaskCategory,
  WorkspaceTaskPriority,
  WorkspaceTaskStatus,
} from '@/types/eduworkspace';

const taskViews = ['All Tasks', 'My Day', 'Upcoming', 'Overdue', 'Completed'] as const;
type TaskView = (typeof taskViews)[number];

const categories: WorkspaceTaskCategory[] = [
  'Academic Course',
  'Assignment',
  'Research Project',
  'Personal',
  'Study Session',
  'Other',
];
const priorities: WorkspaceTaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];
const statuses: WorkspaceTaskStatus[] = ['To Do', 'In Progress', 'Completed'];
const submissionStatuses: AssignmentSubmissionStatus[] = [
  'Not Started',
  'In Progress',
  'Submitted',
  'Graded',
];

interface TaskFormState {
  title: string;
  description: string;
  category: WorkspaceTaskCategory;
  priority: WorkspaceTaskPriority;
  dueDate: string;
  dueTime: string;
  projectId: string;
  reminder: string;
  status: WorkspaceTaskStatus;
}

function emptyTaskForm(projectId = ''): TaskFormState {
  return {
    title: '',
    description: '',
    category: 'Assignment',
    priority: 'Medium',
    dueDate: addDaysIso(todayIso(), 3),
    dueTime: '12:00',
    projectId,
    reminder: '1 day before',
    status: 'To Do',
  };
}

interface AssignmentFormState {
  title: string;
  course: string;
  lecturer: string;
  description: string;
  deadline: string;
  submissionStatus: AssignmentSubmissionStatus;
  associatedDocumentId: string;
  priority: WorkspaceTaskPriority;
  projectId: string;
}

function emptyAssignmentForm(): AssignmentFormState {
  return {
    title: '',
    course: '',
    lecturer: '',
    description: '',
    deadline: addDaysIso(todayIso(), 7),
    submissionStatus: 'Not Started',
    associatedDocumentId: '',
    priority: 'Medium',
    projectId: '',
  };
}

export function EduWorkspaceTasks() {
  const {
    state,
    createTask,
    updateTask,
    deleteTask,
    duplicateTask,
    setTaskStatus,
    createAssignment,
    updateAssignment,
    deleteAssignment,
  } = useEduWorkspace();
  const [activeTab, setActiveTab] = useState<'tasks' | 'assignments'>('tasks');
  const [view, setView] = useState<TaskView>('All Tasks');
  const [layout, setLayout] = useState<'list' | 'board' | 'calendar'>('list');
  const [categoryFilter, setCategoryFilter] = useState<'All' | WorkspaceTaskCategory>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | WorkspaceTaskPriority>('All');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'due' | 'priority' | 'title'>('due');
  const [statusMessage, setStatusMessage] = useState('');
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<WorkspaceTask | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormState>(() => emptyTaskForm());
  const [taskError, setTaskError] = useState('');
  const [assignmentDialogOpen, setAssignmentDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<AcademicAssignment | null>(null);
  const [assignmentForm, setAssignmentForm] = useState<AssignmentFormState>(() =>
    emptyAssignmentForm(),
  );
  const [assignmentError, setAssignmentError] = useState('');
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<WorkspaceTask | null>(null);
  const [deleteAssignmentTarget, setDeleteAssignmentTarget] = useState<AcademicAssignment | null>(
    null,
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const projectParam = params.get('project') ?? '';
    if (params.get('tab') === 'assignments') setActiveTab('assignments');
    if (params.get('new') === '1') {
      if (params.get('tab') === 'assignments') {
        setEditingAssignment(null);
        setAssignmentForm({ ...emptyAssignmentForm(), projectId: projectParam });
        setAssignmentDialogOpen(true);
      } else {
        setEditingTask(null);
        setTaskForm(emptyTaskForm(projectParam));
        setTaskDialogOpen(true);
      }
    }
  }, []);

  const today = todayIso();

  const stats = useMemo(() => {
    const pending = state.tasks.filter((task) => task.status !== 'Completed');
    return {
      total: state.tasks.length,
      pending: pending.length,
      completed: state.tasks.filter((task) => task.status === 'Completed').length,
      overdue: state.tasks.filter((task) => isOverdue(task.dueDate, task.status === 'Completed'))
        .length,
      upcoming: pending.filter((task) => task.dueDate >= today).length,
    };
  }, [state.tasks, today]);

  const visibleTasks = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return state.tasks
      .filter((task) => {
        if (view === 'My Day')
          return isDueToday(task.dueDate) || (task.status !== 'Completed' && task.dueDate <= today);
        if (view === 'Upcoming') return task.status !== 'Completed' && task.dueDate >= today;
        if (view === 'Overdue') return isOverdue(task.dueDate, task.status === 'Completed');
        if (view === 'Completed') return task.status === 'Completed';
        return true;
      })
      .filter((task) => categoryFilter === 'All' || task.category === categoryFilter)
      .filter((task) => priorityFilter === 'All' || task.priority === priorityFilter)
      .filter((task) => {
        if (!cleanQuery) return true;
        const project = state.projects.find((item) => item.id === task.projectId)?.title ?? '';
        return `${task.title} ${task.description} ${task.category} ${project}`
          .toLowerCase()
          .includes(cleanQuery);
      })
      .sort((first, second) => {
        if (sortBy === 'title') return first.title.localeCompare(second.title);
        if (sortBy === 'priority') {
          const order: Record<WorkspaceTaskPriority, number> = {
            Urgent: 0,
            High: 1,
            Medium: 2,
            Low: 3,
          };
          return order[first.priority] - order[second.priority];
        }
        return `${first.dueDate}${first.dueTime ?? ''}`.localeCompare(
          `${second.dueDate}${second.dueTime ?? ''}`,
        );
      });
  }, [categoryFilter, priorityFilter, query, sortBy, state.projects, state.tasks, today, view]);

  const calendarDays = useMemo(
    () =>
      Array.from({ length: 14 }, (_, index) => {
        const date = addDaysIso(today, index);
        return {
          date,
          tasks: visibleTasks.filter((task) => task.dueDate === date),
          assignments: state.assignments.filter((assignment) => assignment.deadline === date),
        };
      }),
    [state.assignments, today, visibleTasks],
  );

  function announce(message: string) {
    setStatusMessage(message);
  }

  function openNewTask() {
    setEditingTask(null);
    setTaskForm(emptyTaskForm());
    setTaskError('');
    setTaskDialogOpen(true);
  }

  function openEditTask(task: WorkspaceTask) {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      dueDate: task.dueDate,
      dueTime: task.dueTime ?? '',
      projectId: task.projectId ?? '',
      reminder: task.reminder,
      status: task.status,
    });
    setTaskError('');
    setTaskDialogOpen(true);
  }

  function submitTask() {
    if (!taskForm.title.trim()) {
      setTaskError('Enter a task title.');
      return;
    }
    if (!taskForm.dueDate) {
      setTaskError('Choose a due date.');
      return;
    }
    const payload = {
      title: taskForm.title.trim(),
      description: taskForm.description.trim(),
      category: taskForm.category,
      priority: taskForm.priority,
      dueDate: taskForm.dueDate,
      dueTime: taskForm.dueTime || undefined,
      projectId: taskForm.projectId || undefined,
      reminder: taskForm.reminder,
      status: taskForm.status,
    };
    if (editingTask) {
      updateTask({ ...editingTask, ...payload });
      announce(`Updated "${payload.title}" in this browser preview.`);
    } else {
      createTask(payload);
      announce(`Created "${payload.title}" in this browser preview.`);
    }
    setTaskDialogOpen(false);
  }

  function openNewAssignment() {
    setEditingAssignment(null);
    setAssignmentForm(emptyAssignmentForm());
    setAssignmentError('');
    setAssignmentDialogOpen(true);
  }

  function openEditAssignment(assignment: AcademicAssignment) {
    setEditingAssignment(assignment);
    setAssignmentForm({
      title: assignment.title,
      course: assignment.course,
      lecturer: assignment.lecturer,
      description: assignment.description,
      deadline: assignment.deadline,
      submissionStatus: assignment.submissionStatus,
      associatedDocumentId: assignment.associatedDocumentId ?? '',
      priority: assignment.priority,
      projectId: assignment.projectId ?? '',
    });
    setAssignmentError('');
    setAssignmentDialogOpen(true);
  }

  function submitAssignment() {
    if (!assignmentForm.title.trim() || !assignmentForm.course.trim()) {
      setAssignmentError('Enter an assignment title and course.');
      return;
    }
    if (!assignmentForm.deadline) {
      setAssignmentError('Choose a submission deadline.');
      return;
    }
    const payload = {
      title: assignmentForm.title.trim(),
      course: assignmentForm.course.trim(),
      lecturer: assignmentForm.lecturer.trim(),
      description: assignmentForm.description.trim(),
      deadline: assignmentForm.deadline,
      submissionStatus: assignmentForm.submissionStatus,
      associatedDocumentId: assignmentForm.associatedDocumentId || undefined,
      priority: assignmentForm.priority,
      projectId: assignmentForm.projectId || undefined,
    };
    if (editingAssignment) {
      updateAssignment({ ...editingAssignment, ...payload });
      announce(`Updated assignment "${payload.title}".`);
    } else {
      createAssignment(payload);
      announce(`Created assignment "${payload.title}" in this browser preview.`);
    }
    setAssignmentDialogOpen(false);
  }

  function renderTaskRow(task: WorkspaceTask) {
    const overdue = isOverdue(task.dueDate, task.status === 'Completed');
    const project = state.projects.find((item) => item.id === task.projectId);
    return (
      <tr key={task.id}>
        <td>
          <div className="ew-task-title-cell">
            <button
              type="button"
              className="ew-check-button"
              aria-label={
                task.status === 'Completed' ? `Reopen ${task.title}` : `Complete ${task.title}`
              }
              onClick={() => {
                const next: WorkspaceTaskStatus =
                  task.status === 'Completed' ? 'To Do' : 'Completed';
                setTaskStatus(task.id, next);
                announce(
                  next === 'Completed' ? `Completed "${task.title}".` : `Reopened "${task.title}".`,
                );
              }}
            >
              {task.status === 'Completed' && <Check size={14} aria-hidden="true" />}
            </button>
            <div>
              <strong>{task.title}</strong>
              <span>{task.description}</span>
            </div>
          </div>
        </td>
        <td>{task.category}</td>
        <td>
          <Chip tone={priorityTone(task.priority)}>{task.priority}</Chip>
        </td>
        <td>
          <span className={overdue ? 'ew-overdue-text' : ''}>
            {formatDate(task.dueDate)}
            {task.dueTime ? ` - ${task.dueTime}` : ''}
          </span>
          {overdue && <Chip tone="amber">Overdue</Chip>}
        </td>
        <td>{project?.title ?? 'No project'}</td>
        <td>
          <Select
            aria-label={`Status for ${task.title}`}
            value={task.status}
            onChange={(event) => {
              setTaskStatus(task.id, event.target.value as WorkspaceTaskStatus);
              announce(`Status changed to ${event.target.value} for "${task.title}".`);
            }}
          >
            {statuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </Select>
        </td>
        <td>
          <div className="ew-inline-actions">
            <Button
              variant="ghost"
              size="small"
              aria-label={`Edit ${task.title}`}
              onClick={() => openEditTask(task)}
            >
              <Edit3 size={14} aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="small"
              aria-label={`Duplicate ${task.title}`}
              onClick={() => {
                if (duplicateTask(task.id)) announce(`Duplicated "${task.title}".`);
              }}
            >
              <Copy size={14} aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="small"
              aria-label={`Set reminder for ${task.title}`}
              onClick={() => {
                const nextReminder =
                  task.reminder === '1 day before' ? '2 hours before' : '1 day before';
                updateTask({ ...task, reminder: nextReminder });
                announce(
                  `Reminder changed to "${nextReminder}" in preview only; no notification is sent.`,
                );
              }}
            >
              <Clock3 size={14} aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="small"
              aria-label={`Delete ${task.title}`}
              onClick={() => setDeleteTaskTarget(task)}
            >
              <Trash2 size={14} aria-hidden="true" />
            </Button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <EduWorkspaceLayout
      title="Tasks and Assignments"
      description="Plan coursework, assignments, study activities and academic projects across list, board and calendar views."
      breadcrumb="Tasks and Assignments"
      actions={
        activeTab === 'tasks' ? (
          <Button onClick={openNewTask}>
            <Plus size={15} aria-hidden="true" />
            Add Task
          </Button>
        ) : (
          <Button onClick={openNewAssignment}>
            <Plus size={15} aria-hidden="true" />
            Add Assignment
          </Button>
        )
      }
    >
      {statusMessage && (
        <p className="ew-status-note" role="status">
          {statusMessage}
        </p>
      )}

      <section className="ew-stat-grid ew-stat-grid-5" aria-label="Task overview">
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <ListChecks size={18} />
          </span>
          <div>
            <span>Total Tasks</span>
            <strong>{stats.total}</strong>
            <small>All sample tasks</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Clock3 size={18} />
          </span>
          <div>
            <span>Pending Tasks</span>
            <strong>{stats.pending}</strong>
            <small>To do and in progress</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <span>Completed Tasks</span>
            <strong>{stats.completed}</strong>
            <small>Finished items</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <CalendarDays size={18} />
          </span>
          <div>
            <span>Overdue Tasks</span>
            <strong>{stats.overdue}</strong>
            <small>Past due date</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Plus size={18} />
          </span>
          <div>
            <span>Upcoming Deadlines</span>
            <strong>{stats.upcoming}</strong>
            <small>Due today or later</small>
          </div>
        </div>
      </section>

      <div className="ew-segmented-tabs" role="tablist" aria-label="Tasks or assignments">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tasks'}
          onClick={() => setActiveTab('tasks')}
        >
          Tasks ({state.tasks.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'assignments'}
          onClick={() => setActiveTab('assignments')}
        >
          Assignments ({state.assignments.length})
        </button>
      </div>

      {activeTab === 'tasks' ? (
        <>
          <div className="ew-task-controls">
            <div className="ew-category-row" role="tablist" aria-label="Task views">
              {taskViews.map((item) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === item}
                  key={item}
                  className={view === item ? 'ew-pill-active' : ''}
                  onClick={() => setView(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="ew-inline-controls">
              <Input
                aria-label="Search tasks"
                placeholder="Search tasks"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <Select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value as typeof categoryFilter)}
              >
                <option value="All">All categories</option>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </Select>
              <Select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(event) => setPriorityFilter(event.target.value as typeof priorityFilter)}
              >
                <option value="All">All priorities</option>
                {priorities.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </Select>
              <Select
                aria-label="Sort tasks"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
              >
                <option value="due">Sort by due date</option>
                <option value="priority">Sort by priority</option>
                <option value="title">Sort by title</option>
              </Select>
              <div className="ew-view-toggle" role="group" aria-label="Task layout">
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={layout === 'list'}
                  onClick={() => setLayout('list')}
                >
                  <ListChecks size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Board view"
                  aria-pressed={layout === 'board'}
                  onClick={() => setLayout('board')}
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Calendar view"
                  aria-pressed={layout === 'calendar'}
                  onClick={() => setLayout('calendar')}
                >
                  <CalendarDays size={15} />
                </button>
              </div>
            </div>
          </div>

          {visibleTasks.length === 0 ? (
            <EduWorkspaceEmpty
              title="No tasks match this view"
              description="Adjust the filters or add a new task to your preview workspace."
              action={<Button onClick={openNewTask}>Add task</Button>}
            />
          ) : layout === 'list' ? (
            <Panel>
              <div className="ew-table-wrap">
                <table className="ew-table ew-task-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Category</th>
                      <th>Priority</th>
                      <th>Due</th>
                      <th>Project</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>{visibleTasks.map(renderTaskRow)}</tbody>
                </table>
              </div>
            </Panel>
          ) : layout === 'board' ? (
            <div className="ew-task-board">
              {statuses.map((status) => {
                const columnTasks = visibleTasks.filter((task) => task.status === status);
                return (
                  <section className="ew-board-column" key={status} aria-label={`${status} tasks`}>
                    <header>
                      <h2>{status}</h2>
                      <span>{columnTasks.length}</span>
                    </header>
                    {columnTasks.length === 0 ? (
                      <p className="ew-inline-note">No tasks in this column.</p>
                    ) : (
                      columnTasks.map((task) => (
                        <article className="ew-board-card" key={task.id}>
                          <div className="ew-board-card-head">
                            <strong>{task.title}</strong>
                            <Chip tone={priorityTone(task.priority)}>{task.priority}</Chip>
                          </div>
                          <p>{task.description || 'No description'}</p>
                          <small>
                            {formatDate(task.dueDate)} -{' '}
                            {state.projects.find((item) => item.id === task.projectId)?.title ??
                              'No project'}
                          </small>
                          <Select
                            aria-label={`Move ${task.title} to another status`}
                            value={task.status}
                            onChange={(event) => {
                              setTaskStatus(task.id, event.target.value as WorkspaceTaskStatus);
                              announce(`Moved "${task.title}" to ${event.target.value}.`);
                            }}
                          >
                            {statuses.map((option) => (
                              <option key={option}>{option}</option>
                            ))}
                          </Select>
                        </article>
                      ))
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <Panel>
              <SectionHeader
                title="Next 14 days"
                description="Tasks and assignment deadlines from the fictional sample data."
              />
              <div className="ew-task-calendar-grid">
                {calendarDays.map((day) => (
                  <article key={day.date} className={day.date === today ? 'ew-calendar-today' : ''}>
                    <header>
                      <strong>
                        {formatDate(day.date, { weekday: 'short', month: 'short', day: 'numeric' })}
                      </strong>
                      {day.date === today && <Chip tone="blue">Today</Chip>}
                    </header>
                    {day.tasks.map((task) => (
                      <div className="ew-calendar-chip" key={task.id}>
                        <span>{task.priority}</span>
                        {task.title}
                      </div>
                    ))}
                    {day.assignments.map((assignment) => (
                      <div
                        className="ew-calendar-chip ew-calendar-chip-assignment"
                        key={assignment.id}
                      >
                        <span>Deadline</span>
                        {assignment.title}
                      </div>
                    ))}
                    {day.tasks.length === 0 && day.assignments.length === 0 && (
                      <p className="ew-inline-note">No items</p>
                    )}
                  </article>
                ))}
              </div>
            </Panel>
          )}
        </>
      ) : (
        <Panel>
          <SectionHeader
            title="Academic assignments"
            description="Track coursework, submission status and linked EduWorkspace documents."
          >
            <Button size="small" onClick={openNewAssignment}>
              <Plus size={14} aria-hidden="true" />
              Assignment
            </Button>
          </SectionHeader>
          {state.assignments.length === 0 ? (
            <EduWorkspaceEmpty
              title="No assignments yet"
              description="Add an assignment to track its course, deadline and submission status."
              action={<Button onClick={openNewAssignment}>Add assignment</Button>}
            />
          ) : (
            <div className="ew-assignment-grid">
              {state.assignments.map((assignment) => {
                const overdue = isOverdue(
                  assignment.deadline,
                  ['Submitted', 'Graded'].includes(assignment.submissionStatus),
                );
                const linkedDocument = state.documents.find(
                  (document) => document.id === assignment.associatedDocumentId,
                );
                return (
                  <article className="ew-assignment-card" key={assignment.id}>
                    <div className="ew-assignment-top">
                      <Chip tone={priorityTone(assignment.priority)}>{assignment.priority}</Chip>
                      <Chip
                        tone={
                          assignment.submissionStatus === 'Submitted' ||
                          assignment.submissionStatus === 'Graded'
                            ? 'green'
                            : overdue
                              ? 'amber'
                              : 'blue'
                        }
                      >
                        {assignment.submissionStatus}
                      </Chip>
                    </div>
                    <h3>{assignment.title}</h3>
                    <span className="ew-assignment-course">{assignment.course}</span>
                    <p>{assignment.description}</p>
                    <dl className="ew-assignment-meta">
                      <div>
                        <dt>Lecturer</dt>
                        <dd>{assignment.lecturer || 'Not supplied'}</dd>
                      </div>
                      <div>
                        <dt>Deadline</dt>
                        <dd className={overdue ? 'ew-overdue-text' : ''}>
                          {formatDate(assignment.deadline)}
                        </dd>
                      </div>
                      <div>
                        <dt>Document</dt>
                        <dd>{linkedDocument ? linkedDocument.title : 'Not linked'}</dd>
                      </div>
                    </dl>
                    <div className="ew-assignment-actions">
                      <Select
                        aria-label={`Submission status for ${assignment.title}`}
                        value={assignment.submissionStatus}
                        onChange={(event) => {
                          updateAssignment({
                            ...assignment,
                            submissionStatus: event.target.value as AssignmentSubmissionStatus,
                          });
                          announce(`Submission status updated to ${event.target.value}.`);
                        }}
                      >
                        {submissionStatuses.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </Select>
                      <Button
                        variant="ghost"
                        size="small"
                        aria-label={`Edit ${assignment.title}`}
                        onClick={() => openEditAssignment(assignment)}
                      >
                        <Edit3 size={14} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="small"
                        aria-label={`Delete ${assignment.title}`}
                        onClick={() => setDeleteAssignmentTarget(assignment)}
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
      )}

      <EduWorkspaceDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        title={editingTask ? 'Edit task' : 'Create a task'}
        description="Tasks are stored in this browser preview only."
        wide
      >
        <div className="ew-form-grid ew-form-grid-2">
          <div className="ew-form-span-2">
            <label className="ew-field-label" htmlFor="task-title">
              Task title *
            </label>
            <Input
              id="task-title"
              value={taskForm.title}
              onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })}
              aria-invalid={Boolean(taskError)}
            />
          </div>
          <div className="ew-form-span-2">
            <label className="ew-field-label" htmlFor="task-description">
              Description
            </label>
            <Textarea
              id="task-description"
              rows={3}
              value={taskForm.description}
              onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })}
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="task-category">
              Category
            </label>
            <Select
              id="task-category"
              value={taskForm.category}
              onChange={(event) =>
                setTaskForm({ ...taskForm, category: event.target.value as WorkspaceTaskCategory })
              }
            >
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="task-priority">
              Priority
            </label>
            <Select
              id="task-priority"
              value={taskForm.priority}
              onChange={(event) =>
                setTaskForm({ ...taskForm, priority: event.target.value as WorkspaceTaskPriority })
              }
            >
              {priorities.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="task-due-date">
              Due date *
            </label>
            <Input
              id="task-due-date"
              type="date"
              value={taskForm.dueDate}
              onChange={(event) => setTaskForm({ ...taskForm, dueDate: event.target.value })}
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="task-due-time">
              Due time
            </label>
            <Input
              id="task-due-time"
              type="time"
              value={taskForm.dueTime}
              onChange={(event) => setTaskForm({ ...taskForm, dueTime: event.target.value })}
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="task-project">
              Associated project
            </label>
            <Select
              id="task-project"
              value={taskForm.projectId}
              onChange={(event) => setTaskForm({ ...taskForm, projectId: event.target.value })}
            >
              <option value="">No project</option>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="task-reminder">
              Reminder
            </label>
            <Select
              id="task-reminder"
              value={taskForm.reminder}
              onChange={(event) => setTaskForm({ ...taskForm, reminder: event.target.value })}
            >
              <option>No reminder</option>
              <option>2 hours before</option>
              <option>Same day</option>
              <option>1 day before</option>
              <option>2 days before</option>
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="task-status">
              Status
            </label>
            <Select
              id="task-status"
              value={taskForm.status}
              onChange={(event) =>
                setTaskForm({ ...taskForm, status: event.target.value as WorkspaceTaskStatus })
              }
            >
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </Select>
          </div>
        </div>
        {taskError && <p className="ew-error-text">{taskError}</p>}
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setTaskDialogOpen(false)}>
            Cancel
          </Button>
          <Button onClick={submitTask}>{editingTask ? 'Save task' : 'Create task'}</Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={assignmentDialogOpen}
        onOpenChange={setAssignmentDialogOpen}
        title={editingAssignment ? 'Edit assignment' : 'Add academic assignment'}
        description="Track course details, submission status and linked documents in this browser preview."
        wide
      >
        <div className="ew-form-grid ew-form-grid-2">
          <div>
            <label className="ew-field-label" htmlFor="assignment-title">
              Assignment title *
            </label>
            <Input
              id="assignment-title"
              value={assignmentForm.title}
              onChange={(event) =>
                setAssignmentForm({ ...assignmentForm, title: event.target.value })
              }
              aria-invalid={Boolean(assignmentError)}
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="assignment-course">
              Course or subject *
            </label>
            <Input
              id="assignment-course"
              value={assignmentForm.course}
              onChange={(event) =>
                setAssignmentForm({ ...assignmentForm, course: event.target.value })
              }
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="assignment-lecturer">
              Lecturer
            </label>
            <Input
              id="assignment-lecturer"
              value={assignmentForm.lecturer}
              onChange={(event) =>
                setAssignmentForm({ ...assignmentForm, lecturer: event.target.value })
              }
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="assignment-deadline">
              Submission deadline *
            </label>
            <Input
              id="assignment-deadline"
              type="date"
              value={assignmentForm.deadline}
              onChange={(event) =>
                setAssignmentForm({ ...assignmentForm, deadline: event.target.value })
              }
            />
          </div>
          <div className="ew-form-span-2">
            <label className="ew-field-label" htmlFor="assignment-description">
              Description
            </label>
            <Textarea
              id="assignment-description"
              rows={3}
              value={assignmentForm.description}
              onChange={(event) =>
                setAssignmentForm({ ...assignmentForm, description: event.target.value })
              }
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="assignment-status">
              Submission status
            </label>
            <Select
              id="assignment-status"
              value={assignmentForm.submissionStatus}
              onChange={(event) =>
                setAssignmentForm({
                  ...assignmentForm,
                  submissionStatus: event.target.value as AssignmentSubmissionStatus,
                })
              }
            >
              {submissionStatuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="assignment-priority">
              Priority
            </label>
            <Select
              id="assignment-priority"
              value={assignmentForm.priority}
              onChange={(event) =>
                setAssignmentForm({
                  ...assignmentForm,
                  priority: event.target.value as WorkspaceTaskPriority,
                })
              }
            >
              {priorities.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="assignment-document">
              Associated document
            </label>
            <Select
              id="assignment-document"
              value={assignmentForm.associatedDocumentId}
              onChange={(event) =>
                setAssignmentForm({ ...assignmentForm, associatedDocumentId: event.target.value })
              }
            >
              <option value="">No linked document</option>
              {state.documents.map((document) => (
                <option key={document.id} value={document.id}>
                  {document.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="assignment-project">
              Associated project
            </label>
            <Select
              id="assignment-project"
              value={assignmentForm.projectId}
              onChange={(event) =>
                setAssignmentForm({ ...assignmentForm, projectId: event.target.value })
              }
            >
              <option value="">No project</option>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </Select>
          </div>
        </div>
        {assignmentError && <p className="ew-error-text">{assignmentError}</p>}
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setAssignmentDialogOpen(false)}>
            Cancel
          </Button>
          <Button onClick={submitAssignment}>
            {editingAssignment ? 'Save assignment' : 'Add assignment'}
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceConfirm
        open={Boolean(deleteTaskTarget)}
        onOpenChange={(open) => !open && setDeleteTaskTarget(null)}
        title="Delete this task?"
        description={
          deleteTaskTarget
            ? `"${deleteTaskTarget.title}" will be removed from this browser preview.`
            : ''
        }
        confirmLabel="Delete task"
        onConfirm={() => {
          if (deleteTaskTarget) {
            deleteTask(deleteTaskTarget.id);
            announce(`Deleted "${deleteTaskTarget.title}".`);
          }
        }}
      />
      <EduWorkspaceConfirm
        open={Boolean(deleteAssignmentTarget)}
        onOpenChange={(open) => !open && setDeleteAssignmentTarget(null)}
        title="Delete this assignment?"
        description={
          deleteAssignmentTarget
            ? `"${deleteAssignmentTarget.title}" will be removed from this browser preview.`
            : ''
        }
        confirmLabel="Delete assignment"
        onConfirm={() => {
          if (deleteAssignmentTarget) {
            deleteAssignment(deleteAssignmentTarget.id);
            announce(`Deleted assignment "${deleteAssignmentTarget.title}".`);
          }
        }}
      />
    </EduWorkspaceLayout>
  );
}
