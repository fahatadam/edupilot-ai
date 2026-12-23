'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bold,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FilePenLine,
  Italic,
  List,
  Plus,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Textarea,
} from '@edupilot/ui';
import {
  Chip,
  Empty,
  FormField,
  Panel,
  ProgressBar,
  SectionHeader,
} from '@/components/dashboard/primitives';
import { useResearchMate } from '@/features/researchmate/researchmate-context';
import { ResearchMateLayout } from '@/features/researchmate/components/researchmate-shell';
import type { ProposalDraft } from '@/types/researchmate';

function wordCount(value: string) {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  );
}

function statusTone(status: ProposalDraft['status']): 'blue' | 'green' | 'neutral' {
  if (status === 'Completed') return 'green';
  if (status === 'In progress') return 'blue';
  return 'neutral';
}

export function ResearchMateProposal() {
  const workspace = useResearchMate();
  const proposals = workspace.state.proposals;
  const [draft, setDraft] = useState<ProposalDraft | null>(
    proposals[0] ? structuredClone(proposals[0]) : null,
  );
  const [activeSectionId, setActiveSectionId] = useState<string>(
    proposals[0]?.sections[0]?.id ?? 'background',
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTitleError, setNewTitleError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [showList, setShowList] = useState(true);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('draft');
    if (requested) {
      const match = workspace.state.proposals.find((item) => item.id === requested);
      if (match) {
        setDraft(structuredClone(match));
        setActiveSectionId(match.sections[0]?.id ?? 'background');
        setShowList(false);
      }
    }
  }, [workspace.state.proposals]);

  const completedRequired = draft
    ? draft.sections.filter((section) => section.required && section.content.trim()).length
    : 0;
  const requiredTotal = draft ? draft.sections.filter((section) => section.required).length : 0;
  const completion = requiredTotal ? Math.round((completedRequired / requiredTotal) * 100) : 0;
  const activeSection = draft?.sections.find((section) => section.id === activeSectionId) ?? null;
  const totalWords = draft
    ? draft.sections.reduce((total, section) => total + wordCount(section.content), 0)
    : 0;

  const draftList = useMemo(
    () =>
      [...proposals].sort(
        (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
      ),
    [proposals],
  );

  function selectProposal(proposal: ProposalDraft) {
    setDraft(structuredClone(proposal));
    setActiveSectionId(proposal.sections[0]?.id ?? 'background');
    setFeedback('');
    setShowList(false);
  }

  function updateSectionContent(content: string) {
    if (!draft || !activeSection) return;
    setDraft({
      ...draft,
      status: 'In progress',
      sections: draft.sections.map((section) =>
        section.id === activeSection.id ? { ...section, content } : section,
      ),
    });
  }

  function saveDraft() {
    if (!draft) return;
    const saved: ProposalDraft = {
      ...draft,
      status:
        completion === 100 ? 'Completed' : draft.status === 'Draft' ? 'In progress' : draft.status,
      updatedAt: new Date().toISOString(),
    };
    workspace.saveProposal(saved);
    setDraft(saved);
    setFeedback(`Saved "${saved.title}" in this browser. No server record was created.`);
  }

  function createDraft() {
    if (!newTitle.trim()) {
      setNewTitleError('Enter a proposal title.');
      return;
    }
    const created = workspace.createProposal(newTitle.trim());
    setCreateOpen(false);
    setNewTitle('');
    setNewTitleError('');
    setDraft(structuredClone(created));
    setActiveSectionId(created.sections[0]?.id ?? 'background');
    setShowList(false);
    setFeedback(`Created sample proposal draft "${created.title}".`);
  }

  async function copyProposalContent() {
    if (!draft) return;
    const content = `${draft.title}\n\n${draft.sections
      .map((section) => `${section.title}\n${section.content || '[Section not written yet]'}`)
      .join('\n\n')}`;
    try {
      await window.navigator.clipboard.writeText(content);
      setFeedback('Copied the proposal text from this browser.');
    } catch {
      setFeedback('Clipboard access was unavailable. Select and copy the text manually.');
    }
  }

  return (
    <ResearchMateLayout
      eyebrow="RESEARCHMATE · PROPOSAL GENERATOR"
      title="Research proposal"
      description="Develop a structured proposal draft section by section. Writing assistance and document export are interface-only until the EduPilot AI services are connected."
      breadcrumb="Proposal"
      actions={
        <>
          {draft && (
            <Button variant="secondary" onClick={() => setShowList((value) => !value)}>
              {showList ? 'Open editor' : 'Recent proposals'}
            </Button>
          )}
          <Button onClick={() => setCreateOpen(true)}>
            <Plus size={15} aria-hidden="true" />
            New proposal
          </Button>
        </>
      }
    >
      {feedback && (
        <div className="rm-success-banner" role="status">
          <Check size={17} aria-hidden="true" />
          {feedback}
        </div>
      )}

      {showList || !draft ? (
        <div className="rm-proposal-dashboard">
          <section className="rm-stat-grid rm-stat-grid-three" aria-label="Proposal summary">
            <div className="rm-stat-card">
              <span className="rm-stat-icon">
                <FilePenLine size={18} aria-hidden="true" />
              </span>
              <div>
                <span>Total proposals</span>
                <strong>{proposals.length}</strong>
                <small>Sample drafts</small>
              </div>
            </div>
            <div className="rm-stat-card">
              <span className="rm-stat-icon">
                <FilePenLine size={18} aria-hidden="true" />
              </span>
              <div>
                <span>Saved drafts</span>
                <strong>{proposals.filter((item) => item.status === 'Draft').length}</strong>
                <small>Not yet in progress</small>
              </div>
            </div>
            <div className="rm-stat-card">
              <span className="rm-stat-icon">
                <CheckCircle2 size={18} aria-hidden="true" />
              </span>
              <div>
                <span>Completed proposals</span>
                <strong>{proposals.filter((item) => item.status === 'Completed').length}</strong>
                <small>All required sections filled</small>
              </div>
            </div>
          </section>
          <Panel>
            <SectionHeader
              title="Recent proposals"
              description="Open a sample proposal to edit its sections or create a new draft."
            >
              <Button size="small" onClick={() => setCreateOpen(true)}>
                <Plus size={14} aria-hidden="true" />
                Create new proposal
              </Button>
            </SectionHeader>
            {draftList.length ? (
              <div className="rm-proposal-list">
                {draftList.map((proposal) => {
                  const required = proposal.sections.filter((section) => section.required);
                  const complete = required.filter((section) => section.content.trim()).length;
                  const percent = required.length
                    ? Math.round((complete / required.length) * 100)
                    : 0;
                  return (
                    <article key={proposal.id}>
                      <div>
                        <Chip tone={statusTone(proposal.status)}>{proposal.status}</Chip>
                        <h3>{proposal.title}</h3>
                        <p>
                          Updated {formatDate(proposal.updatedAt)} · {proposal.sections.length}{' '}
                          sections
                        </p>
                      </div>
                      <div className="rm-proposal-list-progress">
                        <ProgressBar value={percent} label={`${proposal.title} completion`} />
                        <span>{percent}% complete</span>
                      </div>
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => selectProposal(proposal)}
                      >
                        Open proposal
                      </Button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <Empty
                title="No proposal drafts yet"
                description="Create a new sample proposal to start organising your sections."
              >
                <Button onClick={() => setCreateOpen(true)}>Create proposal</Button>
              </Empty>
            )}
          </Panel>
        </div>
      ) : (
        <div className="rm-proposal-workspace">
          <aside className="rm-proposal-sections" aria-label="Proposal sections">
            <div className="rm-proposal-sections-head">
              <span>Sections</span>
              <strong>{completion}% complete</strong>
              <ProgressBar value={completion} label="Proposal completion" />
            </div>
            <ol>
              {draft.sections.map((section) => {
                const done = Boolean(section.content.trim());
                return (
                  <li key={section.id}>
                    <button
                      type="button"
                      aria-current={section.id === activeSectionId ? 'true' : undefined}
                      className={section.id === activeSectionId ? 'rm-section-active' : ''}
                      onClick={() => setActiveSectionId(section.id)}
                    >
                      <span className={done ? 'rm-section-done' : ''}>
                        {done ? <Check size={13} aria-hidden="true" /> : <span />}
                      </span>
                      <div>
                        <strong>{section.title}</strong>
                        <small>
                          {done
                            ? `${wordCount(section.content)} words`
                            : section.required
                              ? 'Required'
                              : 'Optional'}
                        </small>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>

          <div className="rm-proposal-editor">
            <Panel>
              <div className="rm-proposal-title-row">
                <div>
                  <label htmlFor="rm-proposal-title">Proposal title</label>
                  <Input
                    id="rm-proposal-title"
                    value={draft.title}
                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  />
                </div>
                <div className="rm-proposal-meta">
                  <Chip tone="amber">Sample draft</Chip>
                  <span>{totalWords} total words</span>
                </div>
              </div>
              {activeSection && (
                <>
                  <div className="rm-proposal-section-head">
                    <div>
                      <h2>{activeSection.title}</h2>
                      <p>
                        Target about {activeSection.wordTarget} words
                        {activeSection.required ? ' · Required section' : ' · Optional section'}
                      </p>
                    </div>
                    <span>{wordCount(activeSection.content)} words</span>
                  </div>
                  <label htmlFor="rm-proposal-content" className="sr-only">
                    {activeSection.title} content
                  </label>
                  <div
                    className="rm-format-toolbar"
                    role="toolbar"
                    aria-label="Proposal formatting"
                  >
                    <button
                      type="button"
                      aria-label="Insert bold markers"
                      onClick={() => updateSectionContent(`${activeSection.content}**bold text**`)}
                    >
                      <Bold size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Insert italic markers"
                      onClick={() => updateSectionContent(`${activeSection.content}*italic text*`)}
                    >
                      <Italic size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Start a bulleted line"
                      onClick={() => updateSectionContent(`${activeSection.content}\n- `)}
                    >
                      <List size={14} aria-hidden="true" />
                    </button>
                    <span>
                      Formatting inserts plain text markers; no rich-text export is connected.
                    </span>
                  </div>
                  <Textarea
                    id="rm-proposal-content"
                    className="rm-proposal-textarea"
                    rows={18}
                    value={activeSection.content}
                    placeholder="Write this proposal section here. Content stays in this browser."
                    onChange={(event) => updateSectionContent(event.target.value)}
                  />
                  <div className="rm-proposal-editor-actions">
                    <Button onClick={saveDraft}>
                      <Save size={15} aria-hidden="true" />
                      Save draft
                    </Button>
                    <Button variant="secondary" onClick={copyProposalContent}>
                      <Copy size={15} aria-hidden="true" />
                      Copy content
                    </Button>
                    <Button variant="secondary" disabled title="PDF export is not connected">
                      <Download size={15} aria-hidden="true" />
                      PDF (not available)
                    </Button>
                    <Button variant="secondary" disabled title="DOCX export is not connected">
                      <Download size={15} aria-hidden="true" />
                      DOCX (not available)
                    </Button>
                  </div>
                  <p className="rm-export-note">
                    PDF and DOCX export are not generated in this preview. Copy content copies the
                    current draft text only.
                  </p>
                </>
              )}
            </Panel>
          </div>

          <aside className="rm-proposal-side">
            <Panel className="rm-assistant-panel">
              <div className="rm-assistant-heading">
                <span className="rm-assistant-icon">
                  <Sparkles size={18} aria-hidden="true" />
                </span>
                <div>
                  <h2>AI writing assistant</h2>
                  <p>Interface only — no AI service is connected.</p>
                </div>
              </div>
              <div className="rm-assistant-suggestions">
                <span>Future writing actions</span>
                {[
                  'Improve academic writing.',
                  'Expand this section.',
                  'Summarise content.',
                  'Improve clarity.',
                  'Suggest a research structure.',
                  'Review proposal completeness.',
                ].map((action) => (
                  <button type="button" key={action} disabled>
                    {action}
                  </button>
                ))}
              </div>
              <p className="rm-assistant-disclaimer">
                These controls are disabled until the EduPilot AI provider gateway and knowledge
                layer are connected. No text is rewritten or generated here.
              </p>
            </Panel>
            <Panel>
              <SectionHeader title="Research checklist" />
              <ul className="rm-checklist">
                {draft.sections
                  .filter((section) => section.required)
                  .map((section) => {
                    const done = Boolean(section.content.trim());
                    return (
                      <li key={section.id} className={done ? 'rm-checklist-done' : ''}>
                        {done ? (
                          <CheckCircle2 size={16} aria-hidden="true" />
                        ) : (
                          <span className="rm-empty-check" />
                        )}
                        <span>{section.title}</span>
                      </li>
                    );
                  })}
              </ul>
              <p className="rm-muted">
                Checklist completion only checks whether text is present; it does not assess
                academic quality or factual accuracy.
              </p>
            </Panel>
          </aside>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Create a sample proposal draft</DialogTitle>
          <DialogDescription>
            A blank ten-section draft will be created in this browser. No AI content is generated.
          </DialogDescription>
          <FormField label="Proposal title *" htmlFor="rm-new-proposal-title" error={newTitleError}>
            <Input
              id="rm-new-proposal-title"
              value={newTitle}
              aria-invalid={Boolean(newTitleError)}
              placeholder="e.g. Supporting Evidence Traceability in Student Writing"
              onChange={(event) => {
                setNewTitle(event.target.value);
                setNewTitleError('');
              }}
            />
          </FormField>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={createDraft}>Create draft</Button>
          </div>
        </DialogContent>
      </Dialog>
    </ResearchMateLayout>
  );
}
