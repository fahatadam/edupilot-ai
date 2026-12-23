'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  BookOpenText,
  Check,
  Clock3,
  Copy,
  FilePenLine,
  FolderKanban,
  History,
  Library,
  NotebookPen,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Select,
} from '@edupilot/ui';
import { Chip, Empty, Panel, ProgressBar, SectionHeader } from '@/components/dashboard/primitives';
import { useResearchMate } from '@/features/researchmate/researchmate-context';
import { ResearchMateLayout } from '@/features/researchmate/components/researchmate-shell';
import type { ResearchActivity } from '@/types/researchmate';

const activityTypes: (ResearchActivity['type'] | 'All activity')[] = [
  'All activity',
  'Project',
  'Literature',
  'Citation',
  'Proposal',
  'Notes',
  'Search',
];

const activityIcons: Record<ResearchActivity['type'], typeof FolderKanban> = {
  Project: FolderKanban,
  Literature: Library,
  Citation: BookOpenText,
  Proposal: FilePenLine,
  Notes: NotebookPen,
  Search: Search,
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  );
}

export function ResearchMateHistory() {
  const workspace = useResearchMate();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<ResearchActivity['type'] | 'All activity'>('All activity');
  const [dateRange, setDateRange] = useState('All dates');
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const filteredActivity = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const now = Date.now();
    const windowMs =
      dateRange === 'Last 7 days'
        ? 7 * 24 * 60 * 60 * 1000
        : dateRange === 'Last 30 days'
          ? 30 * 24 * 60 * 60 * 1000
          : null;
    return [...workspace.state.activity]
      .filter((activity) => {
        const matchesQuery =
          !needle ||
          `${activity.title} ${activity.detail} ${activity.type}`.toLowerCase().includes(needle);
        const matchesType = type === 'All activity' || activity.type === type;
        const matchesDate =
          windowMs === null || now - new Date(activity.createdAt).getTime() <= windowMs;
        return matchesQuery && matchesType && matchesDate;
      })
      .sort(
        (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
      );
  }, [workspace.state.activity, search, type, dateRange]);

  const archivedProjects = workspace.state.projects.filter(
    (project) => project.status === 'Completed',
  );

  function resetFilters() {
    setSearch('');
    setType('All activity');
    setDateRange('All dates');
  }

  return (
    <ResearchMateLayout
      eyebrow="RESEARCHMATE · HISTORY"
      title="Research history"
      description="Review sample activity from this browser, revisit projects and manage fictional records. History is local to this preview."
      breadcrumb="History"
      actions={
        <Button
          variant="secondary"
          onClick={() => setClearOpen(true)}
          disabled={!workspace.state.activity.length}
        >
          <Trash2 size={15} aria-hidden="true" />
          Clear history
        </Button>
      }
    >
      {feedback && (
        <div className="rm-success-banner" role="status">
          <Check size={17} aria-hidden="true" />
          {feedback}
        </div>
      )}

      <Panel>
        <SectionHeader
          title="Activity timeline"
          description="Search, filter and open the workspace page associated with each sample activity."
        />
        <div className="rm-history-filters">
          <div className="rm-search-field">
            <Search size={16} aria-hidden="true" />
            <Input
              aria-label="Search research history"
              placeholder="Search activity, project or topic"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button type="button" aria-label="Clear history search" onClick={() => setSearch('')}>
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
          <Select
            aria-label="Filter by activity type"
            value={type}
            onChange={(event) =>
              setType(event.target.value as ResearchActivity['type'] | 'All activity')
            }
          >
            {activityTypes.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </Select>
          <Select
            aria-label="Filter by date"
            value={dateRange}
            onChange={(event) => setDateRange(event.target.value)}
          >
            <option>All dates</option>
            <option>Last 7 days</option>
            <option>Last 30 days</option>
          </Select>
          <Button variant="secondary" onClick={resetFilters}>
            Reset filters
          </Button>
        </div>

        {filteredActivity.length ? (
          <ol className="rm-history-timeline">
            {filteredActivity.map((activity) => {
              const Icon = activityIcons[activity.type];
              return (
                <li key={activity.id}>
                  <span className="rm-history-icon">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <div className="rm-history-content">
                    <div>
                      <Chip tone="neutral">{activity.type}</Chip>
                      <time dateTime={activity.createdAt}>
                        {formatDateTime(activity.createdAt)}
                      </time>
                    </div>
                    <h3>
                      <Link href={activity.href}>{activity.title}</Link>
                    </h3>
                    <p>{activity.detail}</p>
                    <Link className="d-text-link" href={activity.href}>
                      Open related workspace
                    </Link>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <Empty
            title="No activity matches"
            description="Try a different search term, activity type or date range."
          >
            <Button variant="secondary" onClick={resetFilters}>
              Reset history filters
            </Button>
          </Empty>
        )}
      </Panel>

      <Panel>
        <SectionHeader
          title="Research projects"
          description="All sample projects saved in this browser, including completed projects."
        />
        {workspace.state.projects.length ? (
          <div className="rm-history-projects">
            {workspace.state.projects.map((project) => (
              <article key={project.id}>
                <div className="rm-history-project-main">
                  <Chip tone={project.status === 'Completed' ? 'green' : 'blue'}>
                    {project.status}
                  </Chip>
                  <h3>
                    <Link href={`/dashboard/researchmate/projects/${project.id}`}>
                      {project.title}
                    </Link>
                  </h3>
                  <p>
                    {project.field} · Updated {formatDate(project.updatedAt)}
                  </p>
                  <ProgressBar value={project.progress} label={`${project.title} progress`} />
                </div>
                <div className="rm-row-actions">
                  <Button asChild size="small" variant="secondary">
                    <Link href={`/dashboard/researchmate/projects/${project.id}`}>Open</Link>
                  </Button>
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => {
                      const copy = workspace.duplicateProject(project.id);
                      if (copy) setFeedback(`Duplicated "${project.title}" as a new local draft.`);
                    }}
                  >
                    <Copy size={14} aria-hidden="true" />
                    Duplicate
                  </Button>
                  {project.status !== 'Completed' && (
                    <Button
                      size="small"
                      variant="ghost"
                      onClick={() => {
                        workspace.archiveProject(project.id);
                        setFeedback(`Archived "${project.title}" in this sample workspace.`);
                      }}
                    >
                      <Archive size={14} aria-hidden="true" />
                      Archive
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete project: ${project.title}`}
                    onClick={() => setDeleteTarget(project.id)}
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title="No projects in history"
            description="Create a sample research project to see it listed here."
          >
            <Button asChild>
              <Link href="/dashboard/researchmate/new">Create project</Link>
            </Button>
          </Empty>
        )}
      </Panel>

      <div className="rm-history-secondary">
        <Panel>
          <SectionHeader
            title="Previous searches"
            description="Sample literature queries recorded in this browser."
          />
          {workspace.state.searches.length ? (
            <div className="rm-history-searches">
              {workspace.state.searches.map((query) => (
                <Link key={query} href="/dashboard/researchmate/literature">
                  <Search size={14} aria-hidden="true" />
                  {query}
                </Link>
              ))}
            </div>
          ) : (
            <p className="rm-muted">No sample searches have been recorded yet.</p>
          )}
        </Panel>
        <Panel>
          <SectionHeader
            title="Archived projects"
            description={`${archivedProjects.length} completed sample ${archivedProjects.length === 1 ? 'project' : 'projects'}.`}
          />
          {archivedProjects.length ? (
            <ul className="rm-archived-list">
              {archivedProjects.map((project) => (
                <li key={project.id}>
                  <div>
                    <strong>{project.title}</strong>
                    <span>
                      <Clock3 size={12} aria-hidden="true" /> Completed{' '}
                      {formatDate(project.updatedAt)}
                    </span>
                  </div>
                  <div className="rm-row-actions">
                    <Button asChild size="small" variant="secondary">
                      <Link href={`/dashboard/researchmate/projects/${project.id}`}>View</Link>
                    </Button>
                    <Button
                      size="small"
                      variant="ghost"
                      onClick={() => {
                        workspace.restoreProject(project.id);
                        setFeedback(
                          `Restored "${project.title}" to active projects in this browser.`,
                        );
                      }}
                    >
                      Restore
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rm-muted">No completed sample projects are archived yet.</p>
          )}
        </Panel>
      </div>

      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Clear research history?</DialogTitle>
          <DialogDescription>
            This removes the sample activity timeline and recent searches from this browser.
            Projects, references and proposal drafts are kept.
          </DialogDescription>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setClearOpen(false)}>
              Keep history
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                workspace.clearHistory();
                setClearOpen(false);
                setFeedback('Cleared sample activity and recent searches from this browser.');
              }}
            >
              Clear history
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Delete this sample research project?</DialogTitle>
          <DialogDescription>
            This removes the project and its notes, questions and document records from this
            browser. It cannot be undone.
          </DialogDescription>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Keep project
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteTarget) workspace.deleteProject(deleteTarget);
                setDeleteTarget(null);
                setFeedback('Deleted the sample research project from this browser.');
              }}
            >
              Delete project
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="rm-history-footer-note">
        <History size={15} aria-hidden="true" />
        <span>
          Sample history is stored locally and resets when you reset the frontend preview.
        </span>
        <RotateCcw size={14} aria-hidden="true" />
      </div>
    </ResearchMateLayout>
  );
}
