'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpenText,
  CheckCircle2,
  Clock3,
  FilePenLine,
  FolderKanban,
  Library,
  Plus,
  Search,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import { Chip, Panel, ProgressBar, SectionHeader } from '@/components/dashboard/primitives';
import { useResearchMate } from '@/features/researchmate/researchmate-context';
import {
  ResearchMateAssistantPanel,
  ResearchMateLayout,
  ResearchMatePrimaryLink,
} from '@/features/researchmate/components/researchmate-shell';

const quickActions = [
  {
    title: 'Start a Research Project',
    description: 'Set up a title, field, methodology and research questions in a guided workflow.',
    href: '/dashboard/researchmate/new',
    icon: Plus,
  },
  {
    title: 'Discover Academic Literature',
    description:
      'Explore the sample literature workspace and test search, filters and source cards.',
    href: '/dashboard/researchmate/literature',
    icon: Search,
  },
  {
    title: 'Manage References',
    description: 'Organise sample references, switch citation styles and build a bibliography.',
    href: '/dashboard/researchmate/citations',
    icon: BookOpenText,
  },
  {
    title: 'Generate a Research Proposal',
    description: 'Draft proposal sections in a structured editor with completion guidance.',
    href: '/dashboard/researchmate/proposal',
    icon: FilePenLine,
  },
];

function statusTone(status: string): 'blue' | 'green' | 'amber' | 'neutral' | 'violet' {
  if (status === 'Completed') return 'green';
  if (status === 'Under Review') return 'violet';
  if (status === 'In Progress') return 'blue';
  return 'neutral';
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  );
}

export function ResearchMateDashboard() {
  const { state } = useResearchMate();
  const projects = state.projects;
  const active = projects.filter((project) => project.status !== 'Completed');
  const averageProgress = projects.length
    ? Math.round(projects.reduce((total, project) => total + project.progress, 0) / projects.length)
    : 0;
  const stats = [
    {
      label: 'Total Research Projects',
      value: projects.length,
      hint: 'Sample projects',
      icon: FolderKanban,
    },
    { label: 'Active Projects', value: active.length, hint: 'Draft and in progress', icon: Clock3 },
    {
      label: 'Saved Research Papers',
      value: state.savedLiteratureIds.length,
      hint: 'Sample literature',
      icon: Library,
    },
    {
      label: 'References Collected',
      value: state.references.length,
      hint: 'Citation library',
      icon: BookOpenText,
    },
    {
      label: 'Research Progress',
      value: `${averageProgress}%`,
      hint: 'Average completion',
      icon: TrendingUp,
    },
  ];

  return (
    <ResearchMateLayout
      title="ResearchMate"
      description="Plan research projects, organise sample literature, manage references and develop proposals in one structured academic workspace."
      breadcrumb="Overview"
      actions={
        <ResearchMatePrimaryLink href="/dashboard/researchmate/new">
          New Research Project
        </ResearchMatePrimaryLink>
      }
    >
      <section className="rm-welcome">
        <div>
          <span className="rm-welcome-kicker">WELCOME BACK</span>
          <h2>What are you researching today?</h2>
          <p>
            ResearchMate helps you move from a research idea to an organised project. Start with a
            question, collect reading notes, plan a methodology and keep your proposal sections in
            one place.
          </p>
          <div className="rm-welcome-actions">
            <Button asChild>
              <Link href="/dashboard/researchmate/new">
                <Plus size={15} aria-hidden="true" />
                Start a research project
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/dashboard/researchmate/literature">Explore sample literature</Link>
            </Button>
          </div>
        </div>
        <div className="rm-welcome-summary" aria-label="Research workspace summary">
          <span>Current sample focus</span>
          <strong>{active[0]?.title ?? 'No active research project'}</strong>
          <p>
            {active[0]?.nextMilestone ?? 'Create a project to begin planning your next milestone.'}
          </p>
          {active[0] && (
            <div className="rm-welcome-progress">
              <ProgressBar value={active[0].progress} label="Current project progress" />
              <small>{active[0].progress}% complete</small>
            </div>
          )}
        </div>
      </section>

      <section className="rm-stat-grid" aria-label="ResearchMate summary statistics">
        {stats.map((stat) => (
          <div className="rm-stat-card" key={stat.label}>
            <span className="rm-stat-icon">
              <stat.icon size={18} aria-hidden="true" />
            </span>
            <div>
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
              <small>{stat.hint}</small>
            </div>
          </div>
        ))}
      </section>

      <section aria-labelledby="rm-quick-actions-heading">
        <SectionHeader
          title="Quick actions"
          description="Start a research task or move straight into an existing workflow."
        />
        <h2 id="rm-quick-actions-heading" className="sr-only">
          ResearchMate quick actions
        </h2>
        <div className="rm-quick-grid">
          {quickActions.map((action) => (
            <Link className="rm-quick-card" href={action.href} key={action.title}>
              <span className="rm-quick-icon">
                <action.icon size={20} aria-hidden="true" />
              </span>
              <h3>{action.title}</h3>
              <p>{action.description}</p>
              <span className="rm-quick-link">
                Open workspace <ArrowUpRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="rm-dashboard-columns">
        <Panel>
          <SectionHeader
            title="Recent research projects"
            description="Sample projects saved in this browser."
            href="/dashboard/researchmate/history"
            action="View history"
          />
          {projects.length ? (
            <div className="rm-project-list">
              {projects.slice(0, 4).map((project) => (
                <article className="rm-project-row" key={project.id}>
                  <div className="rm-project-row-head">
                    <div>
                      <Chip tone={statusTone(project.status)}>{project.status}</Chip>
                      <h3>
                        <Link href={`/dashboard/researchmate/projects/${project.id}`}>
                          {project.title}
                        </Link>
                      </h3>
                      <p>
                        {project.topic} - {project.field}
                      </p>
                    </div>
                    <span className="rm-project-updated">
                      Updated {formatDate(project.updatedAt)}
                    </span>
                  </div>
                  <div className="rm-project-row-progress">
                    <ProgressBar value={project.progress} label={`${project.title} progress`} />
                    <strong>{project.progress}%</strong>
                  </div>
                  <div className="rm-project-row-footer">
                    <span>{project.department}</span>
                    <Link
                      className="d-text-link"
                      href={`/dashboard/researchmate/projects/${project.id}`}
                    >
                      Open project <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rm-inline-empty">
              <p>No sample research projects are saved yet.</p>
              <Button asChild size="small">
                <Link href="/dashboard/researchmate/new">Create a project</Link>
              </Button>
            </div>
          )}
        </Panel>

        <div className="rm-dashboard-side">
          <Panel>
            <SectionHeader
              title="Research activity"
              description="Recent local sample activity."
              href="/dashboard/researchmate/history"
              action="Full history"
            />
            {state.activity.length ? (
              <ul className="rm-timeline">
                {state.activity.slice(0, 5).map((activity) => (
                  <li key={activity.id}>
                    <span className="rm-timeline-dot" aria-hidden="true" />
                    <div>
                      <Link href={activity.href}>{activity.title}</Link>
                      <p>{activity.detail}</p>
                      <span>
                        <Clock3 size={12} aria-hidden="true" /> {formatDate(activity.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rm-inline-empty">
                <CheckCircle2 size={20} aria-hidden="true" />
                <p>No sample activity recorded in this browser.</p>
              </div>
            )}
          </Panel>
          <ResearchMateAssistantPanel
            contextLabel="ResearchMate overview"
            suggestions={[
              'Help me refine my research topic.',
              'Find relevant literature for my topic.',
              'Explain a research methodology.',
              'Help me structure Chapter One.',
            ]}
          />
        </div>
      </div>
    </ResearchMateLayout>
  );
}
