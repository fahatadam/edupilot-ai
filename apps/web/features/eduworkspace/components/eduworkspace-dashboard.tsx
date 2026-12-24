'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FilePlus2,
  FileText,
  FolderKanban,
  ListTodo,
  NotebookPen,
  Plus,
  StickyNote,
  Upload,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import { Chip, Panel, ProgressBar, SectionHeader } from '@/components/dashboard/primitives';
import { useEduWorkspace } from '@/features/eduworkspace/eduworkspace-context';
import {
  EduWorkspaceAssistantPanel,
  EduWorkspaceLayout,
} from '@/features/eduworkspace/components/eduworkspace-shell';
import {
  formatDate,
  formatDateTime,
  isOverdue,
  priorityTone,
  todayIso,
} from '@/features/eduworkspace/utils';

const quickActions = [
  {
    title: 'Create Document',
    description: 'Start from an academic template and open the focused document editor.',
    href: '/dashboard/workspace/documents?new=1',
    icon: FilePlus2,
  },
  {
    title: 'Write a Note',
    description: 'Capture lecture ideas, research observations and study reminders.',
    href: '/dashboard/workspace/notes?new=1',
    icon: StickyNote,
  },
  {
    title: 'Add Assignment',
    description: 'Track coursework, submission status, deadlines and linked documents.',
    href: '/dashboard/workspace/tasks?tab=assignments&new=1',
    icon: ListTodo,
  },
  {
    title: 'Create Academic Project',
    description: 'Organise objectives, milestones, tasks, documents and resources.',
    href: '/dashboard/workspace/projects?new=1',
    icon: FolderKanban,
  },
  {
    title: 'Plan Study Session',
    description: 'Schedule focused study time with a subject, goal and duration.',
    href: '/dashboard/workspace/calendar?new=1',
    icon: CalendarClock,
  },
  {
    title: 'Upload Resource',
    description: 'Add supported local files and organise them into folders.',
    href: '/dashboard/workspace/library?upload=1',
    icon: Upload,
  },
];

export function EduWorkspaceDashboard() {
  const { state } = useEduWorkspace();
  const openDocuments = state.documents.filter((document) => !document.archived);
  const pendingTasks = state.tasks.filter((task) => task.status !== 'Completed');
  const completedTasks = state.tasks.filter((task) => task.status === 'Completed');
  const activeProjects = state.projects.filter((project) => project.status === 'Active');
  const today = todayIso();
  const upcomingEvents = state.events
    .filter((event) => !event.completed && event.startDate >= today)
    .sort((first, second) => first.startDate.localeCompare(second.startDate));
  const upcomingDeadlines = [
    ...pendingTasks.map((task) => ({
      id: `task-${task.id}`,
      title: task.title,
      date: task.dueDate,
      kind: 'Task',
      href: '/dashboard/workspace/tasks',
    })),
    ...state.assignments
      .filter((assignment) => !['Submitted', 'Graded'].includes(assignment.submissionStatus))
      .map((assignment) => ({
        id: `assignment-${assignment.id}`,
        title: assignment.title,
        date: assignment.deadline,
        kind: 'Assignment',
        href: '/dashboard/workspace/tasks?tab=assignments',
      })),
  ].filter((item) => item.date >= today).length;

  const stats = [
    {
      label: 'Total Documents',
      value: openDocuments.length,
      hint: 'Active library documents',
      href: '/dashboard/workspace/documents',
      icon: FileText,
    },
    {
      label: 'Active Tasks',
      value: pendingTasks.length,
      hint: `${completedTasks.length} completed in sample data`,
      href: '/dashboard/workspace/tasks',
      icon: ListTodo,
    },
    {
      label: 'Academic Projects',
      value: state.projects.length,
      hint: `${activeProjects.length} active right now`,
      href: '/dashboard/workspace/projects',
      icon: FolderKanban,
    },
    {
      label: 'Upcoming Deadlines',
      value: upcomingDeadlines,
      hint: 'Tasks and assignments ahead',
      href: '/dashboard/workspace/calendar',
      icon: CalendarClock,
    },
  ];

  const recentDocuments = [...state.documents]
    .filter((document) => !document.archived)
    .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
    .slice(0, 5);
  const recentTasks = [...state.tasks]
    .sort((first, second) => {
      const firstDone = first.status === 'Completed' ? 1 : 0;
      const secondDone = second.status === 'Completed' ? 1 : 0;
      if (firstDone !== secondDone) return firstDone - secondDone;
      return first.dueDate.localeCompare(second.dueDate);
    })
    .slice(0, 5);
  const recentActivity = state.activity.slice(0, 5);
  const completedThisWeek = completedTasks.filter((task) => {
    const updated = new Date(task.updatedAt).getTime();
    return Date.now() - updated < 7 * 24 * 60 * 60 * 1000;
  }).length;
  const plannedStudyHours = state.events
    .filter((event) => event.category === 'Study Session' && event.startDate >= today)
    .reduce((total, event) => {
      const [startHour = 0, startMinute = 0] = event.startTime.split(':').map(Number);
      const [endHour = 0, endMinute = 0] = event.endTime.split(':').map(Number);
      return total + Math.max(0, endHour * 60 + endMinute - (startHour * 60 + startMinute)) / 60;
    }, 0);

  return (
    <EduWorkspaceLayout
      title="EduWorkspace"
      description="Your academic life, organized in one workspace. Manage documents, notes, assignments, projects and study plans from a single environment."
      breadcrumb="Overview"
      actions={
        <Button asChild>
          <Link href="/dashboard/workspace/documents?new=1">
            <Plus size={15} aria-hidden="true" />
            Create New
          </Link>
        </Button>
      }
    >
      <section className="ew-welcome">
        <div>
          <span className="ew-welcome-kicker">YOUR ACADEMIC WORKSPACE</span>
          <h2>Everything you need to stay organized and productive.</h2>
          <p>
            Manage your academic documents, notes, assignments, projects, and study schedule from
            one intelligent workspace.
          </p>
          <div className="ew-welcome-actions">
            <Button asChild>
              <Link href="/dashboard/workspace/documents?new=1">
                <FilePlus2 size={15} aria-hidden="true" />
                Create Document
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/dashboard/workspace/notes?new=1">
                <NotebookPen size={15} aria-hidden="true" />
                Add Note
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/dashboard/workspace/tasks?new=1">
                <ListTodo size={15} aria-hidden="true" />
                Create Task
              </Link>
            </Button>
          </div>
        </div>
        <div className="ew-welcome-summary" aria-label="EduWorkspace summary">
          <span>Today&apos;s academic snapshot</span>
          <strong>{formatDate(today, { weekday: 'long' })}</strong>
          <p>
            {pendingTasks.length} open tasks and {upcomingEvents.length} upcoming calendar items in
            this fictional preview workspace.
          </p>
          <div className="ew-welcome-progress">
            <div>
              <small>Sample task completion</small>
              <strong>
                {state.tasks.length
                  ? Math.round((completedTasks.length / state.tasks.length) * 100)
                  : 0}
                %
              </strong>
            </div>
            <ProgressBar
              value={
                state.tasks.length
                  ? Math.round((completedTasks.length / state.tasks.length) * 100)
                  : 0
              }
              label="Sample task completion"
            />
          </div>
        </div>
      </section>

      <section className="ew-stat-grid" aria-label="Productivity overview">
        {stats.map((stat) => (
          <Link className="ew-stat-card" key={stat.label} href={stat.href}>
            <span className="ew-stat-icon">
              <stat.icon size={18} aria-hidden="true" />
            </span>
            <div>
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
              <small>{stat.hint}</small>
            </div>
            <ArrowUpRight size={14} aria-hidden="true" className="ew-stat-arrow" />
          </Link>
        ))}
      </section>

      <section>
        <SectionHeader
          title="Quick actions"
          description="Move straight into the workflow you need."
        />
        <div className="ew-quick-grid">
          {quickActions.map((action) => (
            <Link className="ew-quick-card" key={action.title} href={action.href}>
              <span className="ew-quick-icon">
                <action.icon size={19} aria-hidden="true" />
              </span>
              <h3>{action.title}</h3>
              <p>{action.description}</p>
              <span className="ew-quick-link">
                Open
                <ArrowUpRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="ew-dashboard-columns">
        <Panel className="ew-span-2">
          <SectionHeader
            title="Recent documents"
            description="Fictional sample documents stored only in this browser."
            href="/dashboard/workspace/documents"
            action="Open document library"
          />
          <div className="ew-table-wrap">
            <table className="ew-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Type</th>
                  <th>Folder</th>
                  <th>Modified</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {recentDocuments.map((document) => (
                  <tr key={document.id}>
                    <td>
                      <Link
                        className="ew-table-title"
                        href={`/dashboard/workspace/documents/${document.id}`}
                      >
                        <FileText size={15} aria-hidden="true" />
                        {document.title}
                      </Link>
                    </td>
                    <td>{document.type}</td>
                    <td>
                      {state.folders.find((folder) => folder.id === document.folderId)?.name ??
                        'Unfiled'}
                    </td>
                    <td>{formatDate(document.updatedAt)}</td>
                    <td>
                      <Chip tone={document.status === 'Completed' ? 'green' : 'blue'}>
                        {document.status}
                      </Chip>
                    </td>
                    <td>
                      <Link
                        className="ew-icon-link"
                        href={`/dashboard/workspace/documents/${document.id}`}
                        aria-label={`Open ${document.title}`}
                      >
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title="My Tasks"
            description="Overdue, upcoming and completed sample states."
            href="/dashboard/workspace/tasks"
            action="Open tasks"
          />
          <ul className="ew-compact-list">
            {recentTasks.map((task) => {
              const overdue = isOverdue(task.dueDate, task.status === 'Completed');
              return (
                <li key={task.id}>
                  <div>
                    <strong>{task.title}</strong>
                    <span>
                      {task.status === 'Completed'
                        ? 'Completed'
                        : overdue
                          ? `Overdue - ${formatDate(task.dueDate)}`
                          : `Due ${formatDate(task.dueDate)}`}
                    </span>
                  </div>
                  <Chip tone={overdue ? 'amber' : priorityTone(task.priority)}>
                    {task.priority}
                  </Chip>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel>
          <SectionHeader
            title="Upcoming schedule"
            description="Next activities from the sample calendar."
            href="/dashboard/workspace/calendar"
            action="Open calendar"
          />
          <ul className="ew-compact-list">
            {upcomingEvents.slice(0, 5).map((event) => (
              <li key={event.id}>
                <div>
                  <strong>{event.title}</strong>
                  <span>
                    {formatDate(event.startDate)} - {event.startTime} to {event.endTime}
                  </span>
                </div>
                <Chip tone="violet">{event.category}</Chip>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <SectionHeader
            title="Recent activity"
            description="Local actions update this timeline."
          />
          <ol className="ew-activity-list">
            {recentActivity.map((activity) => (
              <li key={activity.id}>
                <span className="ew-activity-dot" aria-hidden="true" />
                <div>
                  <strong>{activity.title}</strong>
                  <span>{activity.detail}</span>
                  <small>{formatDateTime(activity.createdAt)}</small>
                </div>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel>
          <SectionHeader
            title="Productivity insights"
            description="Derived from the small fictional sample workspace."
          />
          <div className="ew-insight-grid">
            <div>
              <CheckCircle2 size={17} aria-hidden="true" />
              <strong>{completedThisWeek}</strong>
              <span>Tasks completed in last 7 days</span>
            </div>
            <div>
              <Clock3 size={17} aria-hidden="true" />
              <strong>{pendingTasks.length}</strong>
              <span>Pending tasks</span>
            </div>
            <div>
              <CalendarClock size={17} aria-hidden="true" />
              <strong>{upcomingDeadlines}</strong>
              <span>Upcoming task and assignment deadlines</span>
            </div>
            <div>
              <NotebookPen size={17} aria-hidden="true" />
              <strong>{plannedStudyHours.toFixed(1)}h</strong>
              <span>Study time planned ahead</span>
            </div>
          </div>
          <p className="ew-inline-note">
            These figures are calculated from the local demonstration records and are not real
            academic performance statistics.
          </p>
        </Panel>

        <EduWorkspaceAssistantPanel
          contextLabel={`Workspace overview with ${state.documents.length} sample document${state.documents.length === 1 ? '' : 's'} and ${state.tasks.length} sample task${state.tasks.length === 1 ? '' : 's'}`}
          suggestions={[
            'Organize my tasks for this week',
            'Summarize my recent academic activity',
            'Help me prioritize upcoming deadlines',
            'Create a study plan for my next exam',
          ]}
        />
      </div>
    </EduWorkspaceLayout>
  );
}
