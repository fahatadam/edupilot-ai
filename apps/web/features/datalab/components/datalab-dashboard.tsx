'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock3,
  Database,
  FileBarChart,
  FlaskConical,
  LineChart,
  MessageSquareText,
  Search,
  Upload,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import { Chip, Panel, ProgressBar, SectionHeader } from '@/components/dashboard/primitives';
import { useDataLab } from '@/features/datalab/datalab-context';
import {
  DataLabAssistantPanel,
  DataLabLayout,
  DataLabPrimaryLink,
} from '@/features/datalab/components/datalab-shell';

const quickActions = [
  {
    title: 'Upload Dataset',
    description:
      'Import a small local CSV file, preview its columns and detect data-quality issues.',
    href: '/dashboard/datalab/upload',
    icon: Upload,
  },
  {
    title: 'Explore Dataset',
    description:
      'Open a spreadsheet-style explorer with column profiles and transformation history.',
    href: '/dashboard/datalab/datasets/dataset-performance',
    icon: Database,
  },
  {
    title: 'Statistical Analysis',
    description: 'Run real descriptive and inferential calculations on the fictional sample data.',
    href: '/dashboard/datalab/analysis',
    icon: FlaskConical,
  },
  {
    title: 'Create Visualization',
    description: 'Build responsive Recharts previews and save chart configurations.',
    href: '/dashboard/datalab/visualizations',
    icon: LineChart,
  },
  {
    title: 'Ask AI Data Analyst',
    description: 'Preview the future conversational analyst workspace with dataset context.',
    href: '/dashboard/datalab/ai-analyst',
    icon: MessageSquareText,
  },
  {
    title: 'Generate Analysis Report',
    description:
      'Draft an academic report structure with editable sections and honest export states.',
    href: '/dashboard/datalab/reports',
    icon: FileBarChart,
  },
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  );
}

export function DataLabDashboard() {
  const { state } = useDataLab();
  const datasets = state.datasets;
  const visualizations = state.visualizations;
  const reports = state.reports;
  const analyses = state.analyses;
  const activeAnalyses = analyses.filter((analysis) => analysis.status !== 'Draft');
  const recentDatasets = datasets.slice(0, 5);
  const recentVisualizations = visualizations.slice(0, 4);

  const stats = [
    {
      label: 'Total Datasets',
      value: datasets.length,
      hint: 'Sample and local imports',
      icon: Database,
    },
    {
      label: 'Active Analysis Projects',
      value: activeAnalyses.length,
      hint: 'Saved analyses',
      icon: FlaskConical,
    },
    {
      label: 'Saved Visualizations',
      value: visualizations.length,
      hint: 'Chart configurations',
      icon: BarChart3,
    },
    {
      label: 'Generated Reports',
      value: reports.length,
      hint: 'Draft and completed',
      icon: FileBarChart,
    },
  ];

  return (
    <DataLabLayout
      title="DataLab"
      description="Explore fictional sample datasets, run deterministic statistical calculations, build visualizations and draft academic analysis reports in one academic workspace."
      breadcrumb="Overview"
      actions={
        <DataLabPrimaryLink href="/dashboard/datalab/upload">Upload Dataset</DataLabPrimaryLink>
      }
    >
      <section className="dl-welcome">
        <div>
          <span className="dl-welcome-kicker">WELCOME BACK</span>
          <h2>Your data tells a story. Let&apos;s discover it.</h2>
          <p>
            DataLab helps you move from a raw dataset to a structured academic finding. Upload a
            file, inspect data quality, run statistical tests and prepare a report without losing
            track of what was actually calculated.
          </p>
          <div className="dl-welcome-actions">
            <Button asChild>
              <Link href="/dashboard/datalab/analysis">
                <FlaskConical size={15} aria-hidden="true" />
                Start new analysis
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/dashboard/datalab/datasets/dataset-performance">Explore dataset</Link>
            </Button>
          </div>
        </div>
        <div className="dl-welcome-summary" aria-label="DataLab workspace summary">
          <span>Current sample dataset</span>
          <strong>
            {datasets.find((dataset) => dataset.id === state.activeDatasetId)?.name ??
              'No dataset selected'}
          </strong>
          <p>
            {datasets.find((dataset) => dataset.id === state.activeDatasetId)?.description ??
              'Choose a dataset to begin exploring its columns and quality.'}
          </p>
          <div className="dl-welcome-progress">
            <ProgressBar
              value={Math.min(100, datasets.length * 20)}
              label="Sample dataset library coverage"
            />
            <small>{datasets.length} demonstration datasets available in this browser</small>
          </div>
        </div>
      </section>

      <section className="dl-stat-grid" aria-label="DataLab summary statistics">
        {stats.map((stat) => (
          <div className="dl-stat-card" key={stat.label}>
            <span className="dl-stat-icon">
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

      <section aria-labelledby="dl-quick-actions-heading">
        <SectionHeader title="Quick actions" description="Move straight into a DataLab workflow." />
        <h2 id="dl-quick-actions-heading" className="sr-only">
          DataLab quick actions
        </h2>
        <div className="dl-quick-grid">
          {quickActions.map((action) => (
            <Link className="dl-quick-card" href={action.href} key={action.title}>
              <span className="dl-quick-icon">
                <action.icon size={20} aria-hidden="true" />
              </span>
              <h3>{action.title}</h3>
              <p>{action.description}</p>
              <span className="dl-quick-link">
                Open workspace <ArrowUpRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="dl-dashboard-columns">
        <Panel>
          <SectionHeader
            title="Recent datasets"
            description="Fictional demonstration records saved in this browser."
            href="/dashboard/datalab/upload"
            action="Import data"
          />
          {recentDatasets.length ? (
            <div className="dl-table-wrap">
              <table className="dl-table">
                <thead>
                  <tr>
                    <th scope="col">Dataset</th>
                    <th scope="col">File</th>
                    <th scope="col">Rows</th>
                    <th scope="col">Columns</th>
                    <th scope="col">Modified</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recentDatasets.map((dataset) => (
                    <tr key={dataset.id}>
                      <td>
                        <Link
                          className="dl-table-link"
                          href={`/dashboard/datalab/datasets/${dataset.id}`}
                        >
                          {dataset.name}
                        </Link>
                        <small>{dataset.category}</small>
                      </td>
                      <td>{dataset.fileType}</td>
                      <td>{dataset.rows}</td>
                      <td>{dataset.columns.length}</td>
                      <td>{formatDate(dataset.updatedAt)}</td>
                      <td>
                        <Chip tone={dataset.status === 'Demo dataset' ? 'blue' : 'green'}>
                          {dataset.status}
                        </Chip>
                      </td>
                      <td>
                        <Link
                          className="d-text-link"
                          href={`/dashboard/datalab/datasets/${dataset.id}`}
                        >
                          Explore <ArrowUpRight size={13} aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="dl-inline-note">No datasets are stored in this browser yet.</p>
          )}
        </Panel>

        <div className="dl-dashboard-side">
          <Panel>
            <SectionHeader
              title="Recent analysis projects"
              description="Saved calculations and drafts."
              href="/dashboard/datalab/analysis"
              action="Open analysis"
            />
            {analyses.length ? (
              <ul className="dl-activity-list">
                {analyses.slice(0, 4).map((analysis) => (
                  <li key={analysis.id}>
                    <span className="dl-activity-icon">
                      <FlaskConical size={15} aria-hidden="true" />
                    </span>
                    <div>
                      <strong>{analysis.title}</strong>
                      <p>
                        {analysis.type} ·{' '}
                        {datasets.find((dataset) => dataset.id === analysis.datasetId)?.name ??
                          'Dataset removed'}
                      </p>
                      <small>
                        <Clock3 size={12} aria-hidden="true" /> {formatDate(analysis.createdAt)}
                      </small>
                    </div>
                    <Chip tone={analysis.status === 'Saved' ? 'green' : 'neutral'}>
                      {analysis.status}
                    </Chip>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dl-inline-note">No sample analyses saved yet.</p>
            )}
          </Panel>

          <DataLabAssistantPanel
            contextLabel={
              datasets.find((dataset) => dataset.id === state.activeDatasetId)?.name ??
              'No dataset selected'
            }
            suggestions={[
              'What patterns exist in my dataset?',
              'Which variables have the strongest correlation?',
              'What statistical test should I use?',
              'Explain the distribution of this data.',
            ]}
          />
        </div>
      </div>

      <div className="dl-dashboard-columns">
        <Panel>
          <SectionHeader
            title="Recent visualizations"
            description="Saved chart configurations from the visualization studio."
            href="/dashboard/datalab/visualizations"
            action="Open studio"
          />
          {recentVisualizations.length ? (
            <div className="dl-viz-preview-grid">
              {recentVisualizations.map((visualization) => (
                <article className="dl-viz-preview-card" key={visualization.id}>
                  <div className="dl-viz-preview-visual" aria-hidden="true">
                    <span className={`dl-viz-glyph dl-viz-glyph-${visualization.chartType}`} />
                  </div>
                  <div>
                    <Chip tone="violet">{visualization.chartType}</Chip>
                    <h3>{visualization.title}</h3>
                    <p>
                      {datasets.find((dataset) => dataset.id === visualization.datasetId)?.name ??
                        'Dataset removed'}
                    </p>
                    <small>Updated {formatDate(visualization.updatedAt)}</small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="dl-inline-note">
              Save a chart in the visualization studio to see it here.
            </p>
          )}
        </Panel>

        <div className="dl-dashboard-side">
          <Panel>
            <SectionHeader title="Research activity" description="Recent sample activity." />
            <ul className="dl-timeline">
              {state.activity.slice(0, 5).map((activity) => (
                <li key={activity.id}>
                  <span className="dl-timeline-dot" aria-hidden="true" />
                  <div>
                    <Link href={activity.href}>{activity.title}</Link>
                    <p>{activity.detail}</p>
                    <span>{formatDate(activity.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <SectionHeader
              title="Cross-module readiness"
              description="Prepared for the wider EduPilot ecosystem."
            />
            <div className="dl-integration-list">
              <div>
                <CheckCircle2 size={16} aria-hidden="true" />
                <div>
                  <strong>ResearchMate</strong>
                  <p>
                    Analysis service boundaries are ready for inserting computed tables and charts
                    into research projects later.
                  </p>
                </div>
              </div>
              <div>
                <CheckCircle2 size={16} aria-hidden="true" />
                <div>
                  <strong>EduWorkspace</strong>
                  <p>
                    Export controls describe the future handoff to workspace documents and resource
                    libraries without claiming it is connected.
                  </p>
                </div>
              </div>
            </div>
            <p className="dl-inline-note">
              <Search size={14} aria-hidden="true" /> Use the global workspace search to jump
              between modules.
            </p>
          </Panel>
        </div>
      </div>
    </DataLabLayout>
  );
}
