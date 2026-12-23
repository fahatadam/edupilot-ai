'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenText,
  Check,
  Copy,
  Download,
  Filter,
  Pencil,
  Plus,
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
  Textarea,
} from '@edupilot/ui';
import { Chip, Empty, FormField, Panel } from '@/components/dashboard/primitives';
import {
  formatBibliography,
  formatReference,
  resetReferenceForm,
} from '@/features/researchmate/citation-format';
import { useResearchMate } from '@/features/researchmate/researchmate-context';
import { ResearchMateLayout } from '@/features/researchmate/components/researchmate-shell';
import { researchmateCitationStyles } from '@/data/researchmate';
import type { CitationStyle, ReferenceRecord, ReferenceType } from '@/types/researchmate';

const referenceTypes: ReferenceType[] = [
  'Journal article',
  'Book',
  'Book chapter',
  'Conference paper',
  'Website',
  'Thesis',
  'Report',
];

type ReferenceForm = Omit<ReferenceRecord, 'id' | 'addedAt' | 'isSample'>;

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  );
}

function authorsInput(reference: ReferenceForm | ReferenceRecord) {
  return reference.authors.join('; ');
}

export function ResearchMateCitations() {
  const workspace = useResearchMate();
  const [style, setStyle] = useState<CitationStyle>('APA 7th');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All reference types');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ReferenceRecord | null>(null);
  const [form, setForm] = useState<ReferenceForm>(resetReferenceForm);
  const [formAuthors, setFormAuthors] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [duplicateWarning, setDuplicateWarning] = useState('');
  const [doiOpen, setDoiOpen] = useState(false);
  const [doiValue, setDoiValue] = useState('');
  const [bibliographyOpen, setBibliographyOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ReferenceRecord | null>(null);
  const [feedback, setFeedback] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const references = workspace.state.references;
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return references.filter(
      (reference) =>
        (!needle ||
          `${reference.title} ${reference.authors.join(' ')} ${reference.source} ${reference.doi ?? ''}`
            .toLowerCase()
            .includes(needle)) &&
        (typeFilter === 'All reference types' || reference.type === typeFilter),
    );
  }, [references, search, typeFilter]);

  const recentlyAdded = references.filter((reference) => {
    const added = new Date(reference.addedAt).getTime();
    return Date.now() - added < 1000 * 60 * 60 * 24 * 45;
  }).length;
  const unorganized = references.filter((reference) => !reference.notes?.trim()).length;
  const summary = [
    { label: 'Total References', value: references.length, hint: 'Sample citation library' },
    { label: 'Recently Added', value: recentlyAdded, hint: 'Last 45 sample days' },
    { label: 'References Used', value: references.length, hint: 'Available for bibliography' },
    { label: 'Unorganized References', value: unorganized, hint: 'No personal note yet' },
  ];

  function updateForm<K extends keyof ReferenceForm>(key: K, value: ReferenceForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setFormErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function openCreate() {
    setEditing(null);
    setForm(resetReferenceForm());
    setFormAuthors('');
    setFormErrors({});
    setDuplicateWarning('');
    setFormOpen(true);
  }

  function openEdit(reference: ReferenceRecord) {
    setEditing(reference);
    const { id: _id, addedAt: _addedAt, isSample: _isSample, ...rest } = reference;
    void _id;
    void _addedAt;
    void _isSample;
    setForm(rest);
    setFormAuthors(authorsInput(reference));
    setFormErrors({});
    setDuplicateWarning('');
    setFormOpen(true);
  }

  function validateReference(): boolean {
    const next: Record<string, string> = {};
    if (!form.title.trim()) next.title = 'Enter the reference title.';
    if (!formAuthors.trim()) next.authors = 'Enter at least one author (separate with semicolons).';
    if (!form.year || Number.isNaN(Number(form.year)))
      next.year = 'Enter a valid publication year.';
    if (!form.source.trim()) next.source = 'Enter the journal, publisher or source.';
    setFormErrors(next);
    return Object.keys(next).length === 0;
  }

  function saveReference() {
    if (!validateReference()) return;
    const normalizedTitle = form.title.trim().toLowerCase();
    const duplicate = references.find(
      (reference) =>
        reference.id !== editing?.id && reference.title.trim().toLowerCase() === normalizedTitle,
    );
    if (duplicate && !duplicateWarning) {
      setDuplicateWarning(
        `A reference with this title already exists (${duplicate.authors.join(', ')}, ${duplicate.year}). Save again to keep both sample records.`,
      );
      return;
    }
    const authors = formAuthors
      .split(';')
      .map((author) => author.trim())
      .filter(Boolean);
    const record: ReferenceRecord = {
      ...form,
      id: editing?.id ?? `ref-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
      title: form.title.trim(),
      authors,
      source: form.source.trim(),
      year: Number(form.year),
      addedAt: editing?.addedAt ?? new Date().toISOString(),
      isSample: true,
    };
    if (editing) workspace.updateReference(record);
    else workspace.addReference(record);
    setFeedback(
      editing
        ? `Updated sample reference "${record.title}".`
        : `Added sample reference "${record.title}".`,
    );
    setFormOpen(false);
  }

  async function copyCitation(reference: ReferenceRecord) {
    try {
      await window.navigator.clipboard.writeText(formatReference(reference, style));
      setCopiedId(reference.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setFeedback(
        'Clipboard access was unavailable. Select the citation preview to copy it manually.',
      );
    }
  }

  async function copyBibliography() {
    try {
      await window.navigator.clipboard.writeText(formatBibliography(references, style));
      setFeedback(`Copied the ${style} sample bibliography.`);
    } catch {
      setFeedback('Clipboard access was unavailable. Use the download control instead.');
    }
  }

  function downloadBibliography() {
    const content = formatBibliography(references, style);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `researchmate-sample-bibliography-${style.toLowerCase().replace(/\s+/g, '-')}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    setFeedback('Downloaded a plain-text bibliography generated from the sample references.');
  }

  function importDoi() {
    if (!doiValue.trim()) return;
    setDoiOpen(false);
    setFeedback(
      `DOI lookup is not connected. "${doiValue.trim()}" was not queried or validated. Use "Add reference manually" for sample records.`,
    );
    setDoiValue('');
  }

  return (
    <ResearchMateLayout
      eyebrow="RESEARCHMATE · CITATION MANAGER"
      title="Citation manager"
      description="Organise sample references, preview five citation styles and generate a bibliography. No DOI lookup or citation validation service is connected."
      breadcrumb="Citations"
      actions={
        <>
          <Button variant="secondary" onClick={() => setDoiOpen(true)}>
            Import using DOI
          </Button>
          <Button onClick={openCreate}>
            <Plus size={15} aria-hidden="true" />
            Add reference
          </Button>
        </>
      }
    >
      <section className="rm-stat-grid rm-stat-grid-four" aria-label="Citation summary">
        {summary.map((item) => (
          <div className="rm-stat-card" key={item.label}>
            <span className="rm-stat-icon">
              <BookOpenText size={18} aria-hidden="true" />
            </span>
            <div>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.hint}</small>
            </div>
          </div>
        ))}
      </section>

      {feedback && (
        <div className="rm-success-banner" role="status">
          <Check size={17} aria-hidden="true" />
          {feedback}
        </div>
      )}

      <Panel>
        <div className="rm-citation-toolbar">
          <div className="rm-search-field">
            <Search size={16} aria-hidden="true" />
            <Input
              aria-label="Search references"
              placeholder="Search titles, authors, sources or DOI"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear reference search"
                onClick={() => setSearch('')}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="rm-toolbar-select">
            <Filter size={15} aria-hidden="true" />
            <Select
              aria-label="Filter references by type"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option>All reference types</option>
              {referenceTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </Select>
          </div>
          <div className="rm-toolbar-select">
            <Select
              aria-label="Citation style"
              value={style}
              onChange={(event) => setStyle(event.target.value as CitationStyle)}
            >
              {researchmateCitationStyles.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="secondary" onClick={() => setBibliographyOpen(true)}>
            Generate bibliography
          </Button>
        </div>

        {filtered.length ? (
          <div className="rm-table-wrap">
            <table className="rm-table rm-citation-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Year</th>
                  <th>Type</th>
                  <th>{style} preview</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((reference) => (
                  <tr key={reference.id}>
                    <td>
                      <div className="rm-reference-cell">
                        <strong>{reference.title}</strong>
                        <span>{reference.authors.join(', ')}</span>
                        <span>{reference.source}</span>
                        <Chip tone="amber">Sample reference</Chip>
                      </div>
                    </td>
                    <td>{reference.year}</td>
                    <td>{reference.type}</td>
                    <td>
                      <p className="rm-citation-preview">{formatReference(reference, style)}</p>
                      <small className="rm-muted">
                        Added {formatDate(reference.addedAt)}
                        {reference.doi ? ` · Sample DOI ${reference.doi}` : ' · No verified DOI'}
                      </small>
                    </td>
                    <td>
                      <div className="rm-row-actions">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Copy ${style} citation for ${reference.title}`}
                          onClick={() => copyCitation(reference)}
                        >
                          {copiedId === reference.id ? <Check size={15} /> : <Copy size={15} />}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit reference: ${reference.title}`}
                          onClick={() => openEdit(reference)}
                        >
                          <Pencil size={15} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete reference: ${reference.title}`}
                          onClick={() => setDeleteTarget(reference)}
                        >
                          <Trash2 size={15} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={
              search || typeFilter !== 'All reference types'
                ? 'No references match'
                : 'No references yet'
            }
            description="Try a different search or add a sample reference manually."
          >
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setTypeFilter('All reference types');
              }}
            >
              Reset filters
            </Button>
          </Empty>
        )}
      </Panel>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="dialog-content rm-dialog rm-dialog-wide">
          <DialogTitle>{editing ? 'Edit sample reference' : 'Add a sample reference'}</DialogTitle>
          <DialogDescription>
            Reference metadata is stored in this browser only. Formatting is a demonstration preview
            and is not validated against a citation style guide.
          </DialogDescription>
          <div className="rm-form-grid">
            <FormField label="Reference type" htmlFor="rm-ref-type">
              <Select
                id="rm-ref-type"
                value={form.type}
                onChange={(event) => updateForm('type', event.target.value as ReferenceType)}
              >
                {referenceTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Publication year *" htmlFor="rm-ref-year" error={formErrors.year}>
              <Input
                id="rm-ref-year"
                type="number"
                value={form.year || ''}
                aria-invalid={Boolean(formErrors.year)}
                onChange={(event) => updateForm('year', Number(event.target.value))}
              />
            </FormField>
            <FormField label="Title *" htmlFor="rm-ref-title" error={formErrors.title}>
              <Input
                id="rm-ref-title"
                value={form.title}
                aria-invalid={Boolean(formErrors.title)}
                onChange={(event) => updateForm('title', event.target.value)}
              />
            </FormField>
            <FormField label="Authors *" htmlFor="rm-ref-authors" error={formErrors.authors}>
              <Input
                id="rm-ref-authors"
                value={formAuthors}
                aria-invalid={Boolean(formErrors.authors)}
                placeholder="Okafor, A.; Chen, M."
                onChange={(event) => {
                  setFormAuthors(event.target.value);
                  setFormErrors((current) => {
                    if (!current.authors) return current;
                    const next = { ...current };
                    delete next.authors;
                    return next;
                  });
                }}
              />
            </FormField>
            <FormField
              label="Journal, book or source *"
              htmlFor="rm-ref-source"
              error={formErrors.source}
            >
              <Input
                id="rm-ref-source"
                value={form.source}
                aria-invalid={Boolean(formErrors.source)}
                onChange={(event) => updateForm('source', event.target.value)}
              />
            </FormField>
            {form.type === 'Book' || form.type === 'Book chapter' ? (
              <FormField label="Publisher" htmlFor="rm-ref-publisher" optional>
                <Input
                  id="rm-ref-publisher"
                  value={form.publisher ?? ''}
                  onChange={(event) => updateForm('publisher', event.target.value)}
                />
              </FormField>
            ) : null}
            {form.type === 'Journal article' ||
            form.type === 'Book chapter' ||
            form.type === 'Conference paper' ? (
              <>
                <FormField label="Volume" htmlFor="rm-ref-volume" optional>
                  <Input
                    id="rm-ref-volume"
                    value={form.volume ?? ''}
                    onChange={(event) => updateForm('volume', event.target.value)}
                  />
                </FormField>
                <FormField label="Issue" htmlFor="rm-ref-issue" optional>
                  <Input
                    id="rm-ref-issue"
                    value={form.issue ?? ''}
                    onChange={(event) => updateForm('issue', event.target.value)}
                  />
                </FormField>
                <FormField label="Pages" htmlFor="rm-ref-pages" optional>
                  <Input
                    id="rm-ref-pages"
                    value={form.pages ?? ''}
                    onChange={(event) => updateForm('pages', event.target.value)}
                  />
                </FormField>
              </>
            ) : null}
            {form.type === 'Website' ? (
              <FormField label="Accessed date" htmlFor="rm-ref-accessed" optional>
                <Input
                  id="rm-ref-accessed"
                  type="date"
                  value={form.accessed ?? ''}
                  onChange={(event) => updateForm('accessed', event.target.value)}
                />
              </FormField>
            ) : null}
            <FormField label="DOI" htmlFor="rm-ref-doi" optional>
              <Input
                id="rm-ref-doi"
                value={form.doi ?? ''}
                placeholder="Leave blank if unverified"
                onChange={(event) => updateForm('doi', event.target.value)}
              />
            </FormField>
            <FormField label="URL" htmlFor="rm-ref-url" optional>
              <Input
                id="rm-ref-url"
                value={form.url ?? ''}
                onChange={(event) => updateForm('url', event.target.value)}
              />
            </FormField>
            <FormField label="Personal note" htmlFor="rm-ref-notes" optional>
              <Textarea
                id="rm-ref-notes"
                rows={3}
                value={form.notes ?? ''}
                onChange={(event) => updateForm('notes', event.target.value)}
              />
            </FormField>
          </div>
          {duplicateWarning && (
            <div className="rm-warning-banner" role="alert">
              <AlertTriangle size={17} aria-hidden="true" />
              {duplicateWarning}
            </div>
          )}
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveReference}>{editing ? 'Save changes' : 'Add reference'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={doiOpen} onOpenChange={setDoiOpen}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Import using DOI — not connected</DialogTitle>
          <DialogDescription>
            This preview cannot query Crossref, DataCite or any DOI resolver. No lookup or metadata
            verification will occur.
          </DialogDescription>
          <FormField label="DOI" htmlFor="rm-doi-import">
            <Input
              id="rm-doi-import"
              value={doiValue}
              placeholder="10.xxxx/example"
              onChange={(event) => setDoiValue(event.target.value)}
            />
          </FormField>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setDoiOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!doiValue.trim()} onClick={importDoi}>
              Check lookup status
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={bibliographyOpen} onOpenChange={setBibliographyOpen}>
        <DialogContent className="dialog-content rm-dialog rm-dialog-wide">
          <DialogTitle>Sample bibliography — {style}</DialogTitle>
          <DialogDescription>
            Generated from {references.length} fictional sample references. Verify all metadata and
            formatting before use in real academic work.
          </DialogDescription>
          <pre className="rm-bibliography-preview">{formatBibliography(references, style)}</pre>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setBibliographyOpen(false)}>
              Close
            </Button>
            <Button variant="secondary" onClick={copyBibliography}>
              <Copy size={15} aria-hidden="true" />
              Copy content
            </Button>
            <Button onClick={downloadBibliography}>
              <Download size={15} aria-hidden="true" />
              Download .txt
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Delete this sample reference?</DialogTitle>
          <DialogDescription>
            This removes the reference from your local sample citation library. This cannot be
            undone.
          </DialogDescription>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Keep reference
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteTarget) {
                  workspace.deleteReference(deleteTarget.id);
                  setFeedback(`Deleted sample reference "${deleteTarget.title}".`);
                }
                setDeleteTarget(null);
              }}
            >
              Delete reference
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ResearchMateLayout>
  );
}
