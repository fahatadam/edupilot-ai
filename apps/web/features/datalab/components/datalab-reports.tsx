'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileBarChart,
  Info,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Select,
  Textarea,
} from '@edupilot/ui';
import { Chip, Empty, FormField, Panel, SectionHeader } from '@/components/dashboard/primitives';
import { DataLabLayout } from '@/features/datalab/components/datalab-shell';
import { useDataLab } from '@/features/datalab/datalab-context';
import { downloadTextFile } from '@/features/datalab/csv';
import type { DataLabReport } from '@/types/datalab';

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  );
}

export function DataLabReports() {
  const workspace = useDataLab();
  const reports = workspace.state.reports;
  const datasets = workspace.state.datasets;
  const [selectedId, setSelectedId] = useState(reports[0]?.id ?? '');
  const report = reports.find((item) => item.id === selectedId) ?? reports[0];
  const [titleDraft, setTitleDraft] = useState(report?.title ?? '');
  const [statusDraft, setStatusDraft] = useState<DataLabReport['status']>(
    report?.status ?? 'Draft',
  );
  const [preview, setPreview] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDatasetId, setNewDatasetId] = useState(datasets[0]?.id ?? '');
  const [createError, setCreateError] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const stats = useMemo(
    () => ({
      total: reports.length,
      drafts: reports.filter((item) => item.status === 'Draft').length,
      completed: reports.filter((item) => item.status === 'Completed').length,
      exported: 0,
    }),
    [reports],
  );

  function openReport(next: DataLabReport) {
    setSelectedId(next.id);
    setTitleDraft(next.title);
    setStatusDraft(next.status);
    setPreview(false);
    setFeedback('');
    setError('');
  }

  function saveReport() {
    if (!report) return;
    if (!titleDraft.trim()) {
      setError('Enter a report title before saving.');
      return;
    }
    workspace.updateReport({ ...report, title: titleDraft.trim(), status: statusDraft });
    setFeedback(`Saved "${titleDraft.trim()}" in the browser.`);
    setError('');
  }

  function updateSection(sectionId: string, changes: Partial<DataLabReport['sections'][number]>) {
    if (!report) return;
    workspace.updateReport({
      ...report,
      sections: report.sections.map((section) =>
        section.id === sectionId ? { ...section, ...changes } : section,
      ),
    });
  }

  function createReport() {
    if (!newTitle.trim()) {
      setCreateError('Enter a report title.');
      return;
    }
    const next = workspace.createReport(newTitle.trim(), newDatasetId);
    setCreateOpen(false);
    setNewTitle('');
    setCreateError('');
    setSelectedId(next.id);
    setTitleDraft(next.title);
    setStatusDraft(next.status);
    setFeedback(`Created "${next.title}" in the browser.`);
  }

  function copyReport() {
    if (!report) return;
    const text = [
      report.title,
      '',
      ...report.sections
        .filter((section) => section.included)
        .map((section) => `${section.title}\n${section.content}`),
    ].join('\n\n');
    void window.navigator.clipboard
      .writeText(text)
      .then(() => setFeedback('Copied the included report sections.'))
      .catch(() => setFeedback('Clipboard access was unavailable in this browser.'));
  }

  function exportMarkdown() {
    if (!report) return;
    const content = report.sections
      .filter((section) => section.included)
      .map((section) => `## ${section.title}\n\n${section.content}`)
      .join('\n\n');
    downloadTextFile(`${report.id}.md`, `# ${report.title}\n\n${content}`, 'text/markdown');
    setFeedback('Downloaded a Markdown preview. PDF, DOCX, XLSX and CSV export are pending.');
  }

  return (
    <DataLabLayout
      eyebrow="DATALAB · ACADEMIC REPORTS"
      title="Data reports"
      description="Draft academic analysis reports with editable sections, toggle which sections appear, preview the structure and save changes in this browser."
      breadcrumb="Reports"
      actions={
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus size={15} aria-hidden="true" />
          Create report
        </Button>
      }
    >
      <section className="dl-stat-grid" aria-label="Report summary statistics">
        <div className="dl-stat-card">
          <span className="dl-stat-icon">
            <FileBarChart size={18} aria-hidden="true" />
          </span>
          <div>
            <span>Total Reports</span>
            <strong>{stats.total}</strong>
            <small>Stored in this browser</small>
          </div>
        </div>
        <div className="dl-stat-card">
          <span className="dl-stat-icon">
            <Pencil size={18} aria-hidden="true" />
          </span>
          <div>
            <span>Draft Reports</span>
            <strong>{stats.drafts}</strong>
            <small>Editable drafts</small>
          </div>
        </div>
        <div className="dl-stat-card">
          <span className="dl-stat-icon">
            <Check size={18} aria-hidden="true" />
          </span>
          <div>
            <span>Completed Reports</span>
            <strong>{stats.completed}</strong>
            <small>Marked complete locally</small>
          </div>
        </div>
        <div className="dl-stat-card">
          <span className="dl-stat-icon">
            <Download size={18} aria-hidden="true" />
          </span>
          <div>
            <span>Recently Exported</span>
            <strong>{stats.exported}</strong>
            <small>PDF/DOCX export pending</small>
          </div>
        </div>
      </section>

      {error && (
        <div className="dl-alert dl-alert-warning" role="alert">
          <Info size={16} aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}
      {feedback && (
        <div className="dl-alert dl-alert-success" role="status">
          <Info size={16} aria-hidden="true" />
          <p>{feedback}</p>
        </div>
      )}

      <div className="dl-report-layout">
        <aside className="dl-report-side">
          <Panel>
            <SectionHeader title="Reports library" description="Select a report to edit." />
            {reports.length ? (
              <ul className="dl-report-list">
                {reports.map((item) => (
                  <li key={item.id} className={item.id === report?.id ? 'dl-report-active' : ''}>
                    <button type="button" onClick={() => openReport(item)}>
                      <strong>{item.title}</strong>
                      <span>
                        {datasets.find((dataset) => dataset.id === item.datasetId)?.name ??
                          'Dataset removed'}
                      </span>
                      <small>
                        {formatDate(item.updatedAt)} · {item.status}
                      </small>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete report ${item.title}`}
                      onClick={() => setDeleteId(item.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dl-inline-note">No reports yet.</p>
            )}
          </Panel>
        </aside>

        <div className="dl-report-main">
          {report ? (
            <>
              <Panel>
                <SectionHeader
                  title="Report editor"
                  description="Edit the title, status and section content. Changes save to local storage."
                />
                <div className="dl-form-grid">
                  <FormField label="Report title" htmlFor="report-title">
                    <Input
                      id="report-title"
                      value={titleDraft}
                      onChange={(event) => setTitleDraft(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Status" htmlFor="report-status">
                    <Select
                      id="report-status"
                      value={statusDraft}
                      onChange={(event) =>
                        setStatusDraft(event.target.value as DataLabReport['status'])
                      }
                    >
                      <option>Draft</option>
                      <option>Completed</option>
                    </Select>
                  </FormField>
                </div>
                <div className="dl-form-actions">
                  <Button type="button" onClick={saveReport}>
                    <Save size={15} aria-hidden="true" />
                    Save draft
                  </Button>
                  <Button type="button" variant="secondary" onClick={copyReport}>
                    <Copy size={15} aria-hidden="true" />
                    Copy content
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setPreview((current) => !current)}
                  >
                    <Eye size={15} aria-hidden="true" />
                    {preview ? 'Back to editor' : 'Preview'}
                  </Button>
                </div>
                <p className="dl-inline-note">
                  Demonstrating the report structure with fictional sample content. Export buttons
                  for PDF, DOCX, XLSX and CSV are disabled until the backend report service is
                  connected; Markdown download and copy are available locally.
                </p>
              </Panel>

              {preview ? (
                <Panel>
                  <SectionHeader
                    title={titleDraft || report.title}
                    description={`Preview · ${formatDate(report.updatedAt)}`}
                  />
                  <div className="dl-report-preview">
                    {report.sections
                      .filter((section) => section.included)
                      .map((section, index) => (
                        <section key={section.id}>
                          <span>{String(index + 1).padStart(2, '0')}</span>
                          <h3>{section.title}</h3>
                          <p>{section.content || 'This section is empty.'}</p>
                        </section>
                      ))}
                  </div>
                </Panel>
              ) : (
                <div className="dl-report-sections">
                  {report.sections.map((section) => (
                    <Panel key={section.id}>
                      <div className="dl-report-section-head">
                        <label>
                          <input
                            type="checkbox"
                            checked={section.included}
                            onChange={(event) =>
                              updateSection(section.id, { included: event.target.checked })
                            }
                          />
                          <strong>{section.title}</strong>
                        </label>
                        <Chip tone={section.included ? 'green' : 'neutral'}>
                          {section.included ? 'Included' : 'Hidden'}
                        </Chip>
                      </div>
                      <label className="sr-only" htmlFor={`section-${section.id}`}>
                        {section.title} content
                      </label>
                      <Textarea
                        id={`section-${section.id}`}
                        rows={3}
                        value={section.content}
                        onChange={(event) =>
                          updateSection(section.id, { content: event.target.value })
                        }
                      />
                    </Panel>
                  ))}
                </div>
              )}

              <Panel>
                <SectionHeader
                  title="Export"
                  description="Only formats with working local export are enabled."
                />
                <div className="dl-export-grid">
                  <Button type="button" variant="secondary" onClick={exportMarkdown}>
                    <Download size={15} aria-hidden="true" />
                    Markdown (.md)
                  </Button>
                  <Button type="button" variant="secondary" disabled>
                    <Download size={15} aria-hidden="true" />
                    PDF (pending)
                  </Button>
                  <Button type="button" variant="secondary" disabled>
                    <Download size={15} aria-hidden="true" />
                    DOCX (pending)
                  </Button>
                  <Button type="button" variant="secondary" disabled>
                    <Download size={15} aria-hidden="true" />
                    XLSX (pending)
                  </Button>
                  <Button type="button" variant="secondary" disabled>
                    <Download size={15} aria-hidden="true" />
                    CSV (pending)
                  </Button>
                </div>
              </Panel>
            </>
          ) : (
            <Panel>
              <Empty
                title="No report selected"
                description="Create a report to start drafting an academic analysis structure."
              >
                <Button type="button" onClick={() => setCreateOpen(true)}>
                  Create report
                </Button>
              </Empty>
            </Panel>
          )}
        </div>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="dialog-content d-portal d-dialog">
          <DialogTitle>Create a report</DialogTitle>
          <DialogDescription>
            Start a new academic report draft using one of the fictional sample datasets.
          </DialogDescription>
          <FormField label="Report title" htmlFor="new-report-title" error={createError}>
            <Input
              id="new-report-title"
              value={newTitle}
              onChange={(event) => {
                setNewTitle(event.target.value);
                setCreateError('');
              }}
            />
          </FormField>
          <FormField label="Dataset" htmlFor="new-report-dataset">
            <Select
              id="new-report-dataset"
              value={newDatasetId}
              onChange={(event) => setNewDatasetId(event.target.value)}
            >
              {datasets.map((dataset) => (
                <option key={dataset.id} value={dataset.id}>
                  {dataset.name}
                </option>
              ))}
            </Select>
          </FormField>
          <div className="dl-dialog-actions">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={createReport}>
              Create report
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteId)} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent className="dialog-content d-portal d-dialog">
          <DialogTitle>Delete this report?</DialogTitle>
          <DialogDescription>
            This removes the report from this browser. Nothing is deleted from a server.
          </DialogDescription>
          <div className="dl-dialog-actions">
            <Button type="button" variant="secondary" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!deleteId) return;
                workspace.deleteReport(deleteId);
                const next = reports.find((item) => item.id !== deleteId);
                setSelectedId(next?.id ?? '');
                setDeleteId(null);
                setFeedback('Deleted the report from this browser.');
              }}
            >
              Delete report
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </DataLabLayout>
  );
}
