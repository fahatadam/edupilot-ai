'use client';

import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Filter,
  Library,
  Search,
  SlidersHorizontal,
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
import { Chip, Empty, Panel, SectionHeader } from '@/components/dashboard/primitives';
import { useResearchMate } from '@/features/researchmate/researchmate-context';
import { ResearchMateLayout } from '@/features/researchmate/components/researchmate-shell';
import type { LiteratureRecord, ReferenceType } from '@/types/researchmate';

const allFields = 'All fields';
const allTypes = 'All publication types';
const allAccess = 'All access types';

function literatureTypeToReference(type: LiteratureRecord['publicationType']): ReferenceType {
  if (type === 'Journal article') return 'Journal article';
  if (type === 'Conference paper') return 'Conference paper';
  if (type === 'Book') return 'Book';
  if (type === 'Report') return 'Report';
  return 'Journal article';
}

export function ResearchMateLiterature() {
  const workspace = useResearchMate();
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [field, setField] = useState(allFields);
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState('All years');
  const [journal, setJournal] = useState('All journals');
  const [publicationType, setPublicationType] = useState(allTypes);
  const [access, setAccess] = useState(allAccess);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<LiteratureRecord | null>(null);
  const [projectForRecord, setProjectForRecord] = useState<LiteratureRecord | null>(null);
  const [targetProjectId, setTargetProjectId] = useState(workspace.state.projects[0]?.id ?? '');
  const [feedback, setFeedback] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fields = useMemo(
    () => [allFields, ...new Set(workspace.state.literature.map((record) => record.field))],
    [workspace.state.literature],
  );
  const publicationTypes = useMemo(
    () => [
      allTypes,
      ...new Set(workspace.state.literature.map((record) => record.publicationType)),
    ],
    [workspace.state.literature],
  );
  const years = useMemo(
    () => [
      'All years',
      ...new Set(workspace.state.literature.map((record) => String(record.year))),
    ],
    [workspace.state.literature],
  );
  const journals = useMemo(
    () => ['All journals', ...new Set(workspace.state.literature.map((record) => record.journal))],
    [workspace.state.literature],
  );

  const filtered = useMemo(() => {
    const needle = submittedQuery.trim().toLowerCase();
    return workspace.state.literature.filter((record) => {
      const haystack =
        `${record.title} ${record.authors.join(' ')} ${record.journal} ${record.abstract} ${record.keywords.join(' ')} ${record.field}`.toLowerCase();
      return (
        (!needle || haystack.includes(needle)) &&
        (field === allFields || record.field === field) &&
        (!author.trim() ||
          record.authors.join(' ').toLowerCase().includes(author.trim().toLowerCase())) &&
        (year === 'All years' || String(record.year) === year) &&
        (journal === 'All journals' || record.journal === journal) &&
        (publicationType === allTypes || record.publicationType === publicationType) &&
        (access === allAccess || record.access === access)
      );
    });
  }, [
    workspace.state.literature,
    submittedQuery,
    field,
    author,
    year,
    journal,
    publicationType,
    access,
  ]);

  function submitSearch(nextQuery = query) {
    setSubmittedQuery(nextQuery);
    workspace.recordSearch(nextQuery);
  }

  function resetFilters() {
    setQuery('');
    setSubmittedQuery('');
    setField(allFields);
    setAuthor('');
    setYear('All years');
    setJournal('All journals');
    setPublicationType(allTypes);
    setAccess(allAccess);
  }

  function addToCitationLibrary(record: LiteratureRecord) {
    const exists = workspace.state.references.some(
      (reference) => reference.title.toLowerCase() === record.title.toLowerCase(),
    );
    if (exists) {
      setFeedback(`"${record.title}" is already in the sample citation library.`);
      return;
    }
    workspace.addReference({
      id: `ref-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
      type: literatureTypeToReference(record.publicationType),
      title: record.title,
      authors: record.authors,
      year: record.year,
      source: record.journal,
      doi: record.doi ?? undefined,
      url: record.url ?? undefined,
      addedAt: new Date().toISOString(),
      notes: 'Converted from a fictional sample literature record. Verify metadata before use.',
      isSample: true,
    });
    setFeedback(`Added "${record.title}" to the sample citation library.`);
  }

  function confirmAddToProject() {
    if (!projectForRecord || !targetProjectId) return;
    workspace.addLiteratureToProject(projectForRecord.id, targetProjectId);
    const project = workspace.state.projects.find((item) => item.id === targetProjectId);
    setFeedback(`Added the sample record to "${project?.title ?? 'the selected project'}".`);
    setProjectForRecord(null);
  }

  async function copyIdentifier(record: LiteratureRecord) {
    if (!record.doi) return;
    try {
      await window.navigator.clipboard.writeText(record.doi);
      setCopiedId(record.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setFeedback('Clipboard access was unavailable. Copy the identifier manually.');
    }
  }

  const activeFilters =
    (field !== allFields ? 1 : 0) +
    (author.trim() ? 1 : 0) +
    (year !== 'All years' ? 1 : 0) +
    (journal !== 'All journals' ? 1 : 0) +
    (publicationType !== allTypes ? 1 : 0) +
    (access !== allAccess ? 1 : 0);

  return (
    <ResearchMateLayout
      eyebrow="RESEARCHMATE · LITERATURE DISCOVERY"
      title="Literature discovery"
      description="Search and filter fictional sample source records to test the future literature workflow. No real publication database or verified metadata is connected."
      breadcrumb="Literature"
    >
      <Panel className="rm-literature-search-panel">
        <form
          className="rm-literature-search"
          onSubmit={(event) => {
            event.preventDefault();
            submitSearch();
          }}
        >
          <Search size={20} aria-hidden="true" />
          <Input
            aria-label="Search sample literature"
            placeholder="Search sample titles, authors, keywords or topics"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button type="button" aria-label="Clear literature search" onClick={() => setQuery('')}>
              <X size={16} aria-hidden="true" />
            </button>
          )}
          <Button type="submit">Search</Button>
          <Button
            type="button"
            variant="secondary"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            Filters {activeFilters ? `(${activeFilters})` : ''}
          </Button>
        </form>
        <div className="rm-search-meta">
          <span>
            <Filter size={13} aria-hidden="true" />
            Showing {filtered.length} of {workspace.state.literature.length} sample records
          </span>
          {workspace.state.searches.length > 0 && (
            <div className="rm-recent-searches" aria-label="Recent searches">
              <span>Recent:</span>
              {workspace.state.searches.slice(0, 4).map((search) => (
                <button
                  type="button"
                  key={search}
                  onClick={() => {
                    setQuery(search);
                    submitSearch(search);
                  }}
                >
                  {search}
                </button>
              ))}
            </div>
          )}
        </div>
        {filtersOpen && (
          <div className="rm-filter-panel">
            <div>
              <label htmlFor="rm-lit-field">Academic field</label>
              <Select
                id="rm-lit-field"
                value={field}
                onChange={(event) => setField(event.target.value)}
              >
                {fields.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="rm-lit-author">Author</label>
              <Input
                id="rm-lit-author"
                value={author}
                placeholder="e.g. Okafor"
                onChange={(event) => setAuthor(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="rm-lit-year">Publication year</label>
              <Select
                id="rm-lit-year"
                value={year}
                onChange={(event) => setYear(event.target.value)}
              >
                {years.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="rm-lit-type">Publication type</label>
              <Select
                id="rm-lit-type"
                value={publicationType}
                onChange={(event) => setPublicationType(event.target.value)}
              >
                {publicationTypes.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="rm-lit-journal">Journal or source</label>
              <Select
                id="rm-lit-journal"
                value={journal}
                onChange={(event) => setJournal(event.target.value)}
              >
                {journals.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="rm-lit-access">Access availability</label>
              <Select
                id="rm-lit-access"
                value={access}
                onChange={(event) => setAccess(event.target.value)}
              >
                <option>{allAccess}</option>
                <option>Open access</option>
                <option>Institutional access</option>
                <option>Abstract only</option>
              </Select>
            </div>
            <Button variant="secondary" onClick={resetFilters}>
              Reset filters
            </Button>
          </div>
        )}
      </Panel>

      {feedback && (
        <div className="rm-success-banner" role="status">
          <Check size={17} aria-hidden="true" />
          {feedback}
        </div>
      )}

      <div className="rm-literature-heading">
        <SectionHeader
          title="Sample search results"
          description="These records are fictional interface examples. They are not verified publications, authors or DOIs."
        />
        <Chip tone="amber">Sample data only</Chip>
      </div>

      {filtered.length ? (
        <div className="rm-literature-grid">
          {filtered.map((record) => {
            const saved = workspace.state.savedLiteratureIds.includes(record.id);
            return (
              <article className="rm-literature-card" key={record.id}>
                <div className="rm-lit-badges">
                  <Chip tone="amber">Sample record</Chip>
                  <Chip tone="neutral">{record.publicationType}</Chip>
                  <Chip tone="neutral">{record.access}</Chip>
                </div>
                <h3>{record.title}</h3>
                <p className="rm-lit-authors">
                  {record.authors.join(', ')} · {record.year}
                </p>
                <p className="rm-lit-journal">{record.journal}</p>
                <p className="rm-lit-abstract">{record.abstract}</p>
                <div className="rm-keyword-row">
                  {record.keywords.map((keyword) => (
                    <span key={keyword}>{keyword}</span>
                  ))}
                </div>
                <div className="rm-lit-identifier">
                  {record.doi ? (
                    <>
                      <span>Sample identifier: {record.doi}</span>
                      <Button
                        size="small"
                        variant="ghost"
                        aria-label={`Copy sample identifier for ${record.title}`}
                        onClick={() => copyIdentifier(record)}
                      >
                        {copiedId === record.id ? <Check size={14} /> : <Copy size={14} />}
                        {copiedId === record.id ? 'Copied' : 'Copy'}
                      </Button>
                    </>
                  ) : (
                    <span>No verified DOI available for this sample record</span>
                  )}
                </div>
                <div className="rm-lit-actions">
                  <Button size="small" variant="secondary" onClick={() => setSelected(record)}>
                    View details
                  </Button>
                  <Button
                    size="small"
                    variant={saved ? 'primary' : 'secondary'}
                    onClick={() => workspace.toggleSavedLiterature(record.id)}
                  >
                    {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                    {saved ? 'Saved' : 'Save paper'}
                  </Button>
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={!workspace.state.projects.length}
                    onClick={() => {
                      setProjectForRecord(record);
                      setTargetProjectId(workspace.state.projects[0]?.id ?? '');
                    }}
                  >
                    Add to project
                  </Button>
                  <Button size="small" variant="ghost" onClick={() => addToCitationLibrary(record)}>
                    Add to citations
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Panel>
          <Empty
            title="No sample records match"
            description="Try a broader query or reset the filters to see all fictional sample records."
          >
            <Button variant="secondary" onClick={resetFilters}>
              Reset search and filters
            </Button>
          </Empty>
        </Panel>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="dialog-content rm-dialog rm-dialog-wide">
          {selected && (
            <>
              <DialogTitle>{selected.title}</DialogTitle>
              <DialogDescription>
                Fictional sample record for interface demonstration. Not a verified academic source.
              </DialogDescription>
              <div className="rm-lit-badges">
                <Chip tone="amber">Sample record</Chip>
                <Chip tone="neutral">{selected.publicationType}</Chip>
                <Chip tone="neutral">{selected.field}</Chip>
              </div>
              <dl className="rm-detail-list">
                <div>
                  <dt>Authors</dt>
                  <dd>{selected.authors.join(', ')}</dd>
                </div>
                <div>
                  <dt>Publication year</dt>
                  <dd>{selected.year}</dd>
                </div>
                <div>
                  <dt>Journal or source</dt>
                  <dd>{selected.journal}</dd>
                </div>
                <div>
                  <dt>DOI or identifier</dt>
                  <dd>{selected.doi ?? 'No verified DOI available'}</dd>
                </div>
                <div>
                  <dt>Keywords</dt>
                  <dd>{selected.keywords.join(', ')}</dd>
                </div>
                <div>
                  <dt>Abstract</dt>
                  <dd>{selected.abstract}</dd>
                </div>
                <div>
                  <dt>Data integrity note</dt>
                  <dd>{selected.relevanceNote}</dd>
                </div>
              </dl>
              <div className="rm-dialog-actions">
                <Button variant="secondary" onClick={() => setSelected(null)}>
                  Close
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    workspace.toggleSavedLiterature(selected.id);
                    setSelected(null);
                  }}
                >
                  {workspace.state.savedLiteratureIds.includes(selected.id)
                    ? 'Remove from saved'
                    : 'Save sample paper'}
                </Button>
                <Button
                  onClick={() => {
                    setProjectForRecord(selected);
                    setTargetProjectId(workspace.state.projects[0]?.id ?? '');
                    setSelected(null);
                  }}
                >
                  <Library size={15} aria-hidden="true" />
                  Add to project
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(projectForRecord)}
        onOpenChange={(open) => !open && setProjectForRecord(null)}
      >
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Add sample source to a project</DialogTitle>
          <DialogDescription>
            The source will be attached to a fictional project in this browser only.
          </DialogDescription>
          {workspace.state.projects.length ? (
            <>
              <div className="rm-dialog-field">
                <label htmlFor="rm-lit-project">Research project</label>
                <Select
                  id="rm-lit-project"
                  value={targetProjectId}
                  onChange={(event) => setTargetProjectId(event.target.value)}
                >
                  {workspace.state.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="rm-dialog-actions">
                <Button variant="secondary" onClick={() => setProjectForRecord(null)}>
                  Cancel
                </Button>
                <Button onClick={confirmAddToProject}>Add to project</Button>
              </div>
            </>
          ) : (
            <Empty
              title="No sample project available"
              description="Create a research project first, then return to add sample literature."
            >
              <Button variant="secondary" onClick={() => setProjectForRecord(null)}>
                Close
              </Button>
            </Empty>
          )}
        </DialogContent>
      </Dialog>
    </ResearchMateLayout>
  );
}
