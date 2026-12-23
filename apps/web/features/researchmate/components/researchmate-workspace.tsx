'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  FileText,
  Library,
  NotebookPen,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Save,
  Search,
  Share2,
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
import {
  Chip,
  Empty,
  FormField,
  Panel,
  ProgressBar,
  SectionHeader,
} from '@/components/dashboard/primitives';
import {
  researchmateIdentifier,
  useResearchMate,
} from '@/features/researchmate/researchmate-context';
import {
  ResearchMateAssistantPanel,
  ResearchMateLayout,
} from '@/features/researchmate/components/researchmate-shell';
import type { ResearchNote, ResearchProject, ResearchQuestion } from '@/types/researchmate';

type WorkspaceTab =
  'overview' | 'questions' | 'literature' | 'methodology' | 'notes' | 'documents' | 'assistant';

const workspaceTabs: { id: WorkspaceTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'questions', label: 'Research Questions' },
  { id: 'literature', label: 'Literature' },
  { id: 'methodology', label: 'Methodology' },
  { id: 'notes', label: 'Research Notes' },
  { id: 'documents', label: 'Documents' },
  { id: 'assistant', label: 'AI Research Assistant' },
];

const noteCategories: ResearchNote['category'][] = [
  'Literature',
  'Methodology',
  'Observations',
  'To review',
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  );
}

function statusTone(status: string): 'blue' | 'green' | 'amber' | 'neutral' | 'violet' {
  if (status === 'Completed') return 'green';
  if (status === 'Under Review') return 'violet';
  if (status === 'In Progress') return 'blue';
  return 'neutral';
}

export function ResearchMateWorkspace({ projectId }: { projectId: string }) {
  const workspace = useResearchMate();
  const project = workspace.state.projects.find((item) => item.id === projectId);
  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [questionOpen, setQuestionOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<ResearchQuestion | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [questionKind, setQuestionKind] = useState<ResearchQuestion['kind']>('secondary');
  const [questionError, setQuestionError] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<ResearchNote | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteCategory, setNoteCategory] = useState<ResearchNote['category']>('Literature');
  const [noteError, setNoteError] = useState('');
  const [noteSearch, setNoteSearch] = useState('');
  const [methodologyDraft, setMethodologyDraft] = useState(project?.methodologyDetails ?? null);
  const [previewDocument, setPreviewDocument] = useState<
    ResearchProject['documents'][number] | null
  >(null);
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const projectLiterature = useMemo(() => {
    if (!project) return [];
    return workspace.state.literature.filter((record) => project.literatureIds.includes(record.id));
  }, [project, workspace.state.literature]);

  if (!project) {
    return (
      <ResearchMateLayout
        eyebrow="RESEARCHMATE · PROJECT WORKSPACE"
        title="Project not found"
        description="This sample project is not available in this browser. It may have been deleted or created in a different browser session."
        breadcrumb="Project not found"
      >
        <Panel>
          <Empty
            title="We could not find that research project"
            description="Return to the ResearchMate dashboard or open Research History to choose another sample project."
          >
            <Button asChild>
              <Link href="/dashboard/researchmate">Back to ResearchMate</Link>
            </Button>
          </Empty>
        </Panel>
      </ResearchMateLayout>
    );
  }

  const currentProject = project;
  const sortedNotes = [...project.notes].sort(
    (left, right) => Number(right.pinned) - Number(left.pinned),
  );
  const filteredNotes = sortedNotes.filter((note) =>
    `${note.title} ${note.body} ${note.category}`.toLowerCase().includes(noteSearch.toLowerCase()),
  );
  const completedQuestions = project.researchQuestions.filter(
    (question) => question.completed,
  ).length;

  function openNewQuestion() {
    setEditingQuestion(null);
    setQuestionText('');
    setQuestionKind('secondary');
    setQuestionError('');
    setQuestionOpen(true);
  }

  function openEditQuestion(question: ResearchQuestion) {
    setEditingQuestion(question);
    setQuestionText(question.text);
    setQuestionKind(question.kind);
    setQuestionError('');
    setQuestionOpen(true);
  }

  function saveQuestion() {
    if (!questionText.trim()) {
      setQuestionError('Enter a research question.');
      return;
    }
    if (editingQuestion) {
      workspace.updateQuestion(currentProject.id, {
        ...editingQuestion,
        text: questionText.trim(),
        kind: questionKind,
      });
    } else {
      workspace.addQuestion(currentProject.id, {
        id: researchmateIdentifier('rq'),
        text: questionText.trim(),
        kind: questionKind,
        completed: false,
      });
    }
    setQuestionOpen(false);
  }

  function openNewNote() {
    setEditingNote(null);
    setNoteTitle('');
    setNoteBody('');
    setNoteCategory('Literature');
    setNoteError('');
    setNoteOpen(true);
  }

  function openEditNote(note: ResearchNote) {
    setEditingNote(note);
    setNoteTitle(note.title);
    setNoteBody(note.body);
    setNoteCategory(note.category);
    setNoteError('');
    setNoteOpen(true);
  }

  function saveNote() {
    if (!noteTitle.trim() || !noteBody.trim()) {
      setNoteError('Add a note title and content.');
      return;
    }
    const now = new Date().toISOString();
    if (editingNote) {
      workspace.updateNote(currentProject.id, {
        ...editingNote,
        title: noteTitle.trim(),
        body: noteBody.trim(),
        category: noteCategory,
        updatedAt: now,
      });
    } else {
      workspace.addNote(currentProject.id, {
        id: researchmateIdentifier('note'),
        title: noteTitle.trim(),
        body: noteBody.trim(),
        category: noteCategory,
        pinned: false,
        updatedAt: now,
      });
    }
    setNoteOpen(false);
  }

  function saveMethodology() {
    if (!methodologyDraft) return;
    workspace.updateProject({
      ...currentProject,
      methodologyDetails: methodologyDraft,
      methodology: methodologyDraft.approach,
    });
  }

  return (
    <ResearchMateLayout
      eyebrow="RESEARCHMATE · PROJECT WORKSPACE"
      title={project.title}
      description={`${project.topic} · ${project.field} · ${project.department}`}
      breadcrumb="Project Workspace"
      actions={
        <>
          <Chip tone={statusTone(project.status)}>{project.status}</Chip>
          <Button variant="secondary" onClick={() => setShareOpen(true)}>
            <Share2 size={15} aria-hidden="true" />
            Share
          </Button>
          <Button variant="secondary" onClick={() => setOptionsOpen(true)}>
            More options
          </Button>
          <Button asChild variant="secondary">
            <Link href="/dashboard/researchmate">
              <ArrowLeft size={15} aria-hidden="true" />
              All projects
            </Link>
          </Button>
        </>
      }
    >
      <section className="rm-project-summary-bar">
        <div>
          <span>Overall progress</span>
          <strong>{project.progress}%</strong>
          <ProgressBar value={project.progress} label="Project completion progress" />
        </div>
        <div>
          <span>Next milestone</span>
          <strong>{project.nextMilestone}</strong>
        </div>
        <div>
          <span>Last updated</span>
          <strong>{formatDate(project.updatedAt)}</strong>
        </div>
        <div>
          <span>Citation style</span>
          <strong>{project.citationStyle}</strong>
        </div>
      </section>

      <nav className="rm-workspace-tabs" aria-label="Project workspace sections">
        {workspaceTabs.map((item) => (
          <button
            type="button"
            key={item.id}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && (
        <div className="rm-workspace-grid">
          <div className="rm-workspace-main">
            <Panel>
              <SectionHeader
                title="Project summary"
                description="Sample project context and purpose."
              />
              <p className="rm-prose">{project.description}</p>
              <div className="rm-meta-grid">
                <div>
                  <span>Research type</span>
                  <strong>{project.researchType}</strong>
                </div>
                <div>
                  <span>Academic level</span>
                  <strong>{project.level}</strong>
                </div>
                <div>
                  <span>Language</span>
                  <strong>{project.language}</strong>
                </div>
                <div>
                  <span>Methodology</span>
                  <strong>{project.methodology}</strong>
                </div>
              </div>
            </Panel>
            <Panel>
              <SectionHeader
                title="Research objectives"
                description="What this sample project aims to achieve."
              />
              <ul className="rm-check-list">
                {project.objectives.map((objective) => (
                  <li key={objective}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {objective}
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel>
              <SectionHeader
                title="Research questions"
                description={`${completedQuestions} of ${project.researchQuestions.length} marked complete.`}
              >
                <Button size="small" variant="secondary" onClick={() => setTab('questions')}>
                  Manage questions
                </Button>
              </SectionHeader>
              {project.researchQuestions.length ? (
                <ul className="rm-question-preview">
                  {project.researchQuestions.map((question) => (
                    <li key={question.id}>
                      <Chip tone={question.kind === 'primary' ? 'blue' : 'neutral'}>
                        {question.kind === 'primary' ? 'Primary' : 'Secondary'}
                      </Chip>
                      <span>{question.text}</span>
                      {question.completed && (
                        <CheckCircle2 size={16} aria-label="Marked complete" className="rm-good" />
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rm-muted">No research questions have been added yet.</p>
              )}
            </Panel>
          </div>
          <aside className="rm-workspace-side">
            <Panel>
              <SectionHeader title="Project milestones" />
              <ul className="rm-milestones">
                <li>
                  <span className="rm-milestone-done">
                    <Check size={13} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>Project scope defined</strong>
                    <small>Completed · sample</small>
                  </div>
                </li>
                <li>
                  <span>
                    <BookOpen size={13} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{project.nextMilestone}</strong>
                    <small>Current focus · {project.progress}% overall</small>
                  </div>
                </li>
                <li>
                  <span>
                    <ClipboardList size={13} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>Draft review with supervisor</strong>
                    <small>Upcoming · sample</small>
                  </div>
                </li>
              </ul>
            </Panel>
            <Panel>
              <SectionHeader title="Quick links" />
              <div className="rm-stack-links">
                <button type="button" onClick={() => setTab('literature')}>
                  <Library size={16} aria-hidden="true" />
                  Saved project literature
                  <span>{projectLiterature.length}</span>
                </button>
                <button type="button" onClick={() => setTab('notes')}>
                  <NotebookPen size={16} aria-hidden="true" />
                  Research notes
                  <span>{project.notes.length}</span>
                </button>
                <button type="button" onClick={() => setTab('documents')}>
                  <FileText size={16} aria-hidden="true" />
                  Project documents
                  <span>{project.documents.length}</span>
                </button>
              </div>
            </Panel>
          </aside>
        </div>
      )}

      {tab === 'questions' && (
        <Panel>
          <SectionHeader
            title="Research questions"
            description="Organise primary and secondary questions and track which ones are complete."
          >
            <Button size="small" onClick={openNewQuestion}>
              <Plus size={14} aria-hidden="true" />
              Add question
            </Button>
          </SectionHeader>
          {project.researchQuestions.length ? (
            <ul className="rm-question-list">
              {project.researchQuestions.map((question) => (
                <li key={question.id}>
                  <button
                    type="button"
                    className="rm-question-toggle"
                    aria-label={`${question.completed ? 'Mark incomplete' : 'Mark complete'}: ${question.text}`}
                    onClick={() =>
                      workspace.updateQuestion(project.id, {
                        ...question,
                        completed: !question.completed,
                      })
                    }
                  >
                    {question.completed ? (
                      <CheckCircle2 size={19} />
                    ) : (
                      <span className="rm-empty-check" />
                    )}
                  </button>
                  <div className="rm-question-content">
                    <div>
                      <Chip tone={question.kind === 'primary' ? 'blue' : 'neutral'}>
                        {question.kind === 'primary' ? 'Primary' : 'Secondary'}
                      </Chip>
                      {question.completed && <Chip tone="green">Complete</Chip>}
                    </div>
                    <p>{question.text}</p>
                  </div>
                  <div className="rm-row-actions">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Edit question: ${question.text}`}
                      onClick={() => openEditQuestion(question)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete question: ${question.text}`}
                      onClick={() => workspace.deleteQuestion(project.id, question.id)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              title="No research questions yet"
              description="Add a primary question and supporting questions to guide your project."
            >
              <Button onClick={openNewQuestion}>
                <Plus size={14} aria-hidden="true" />
                Add question
              </Button>
            </Empty>
          )}
        </Panel>
      )}

      {tab === 'literature' && (
        <Panel>
          <SectionHeader
            title="Project literature"
            description="Sample source records attached to this project. None are verified publications."
          >
            <Button asChild size="small" variant="secondary">
              <Link href="/dashboard/researchmate/literature">Find sample literature</Link>
            </Button>
          </SectionHeader>
          {projectLiterature.length ? (
            <div className="rm-project-literature">
              {projectLiterature.map((record) => (
                <article key={record.id}>
                  <div className="rm-lit-badges">
                    <Chip tone="amber">Sample record</Chip>
                    <Chip tone="neutral">{record.publicationType}</Chip>
                  </div>
                  <h3>{record.title}</h3>
                  <p className="rm-lit-authors">
                    {record.authors.join(', ')} · {record.year} · {record.journal}
                  </p>
                  <p>{record.abstract}</p>
                  <div className="rm-lit-footer">
                    <span>{record.relevanceNote}</span>
                    <Button
                      size="small"
                      variant="ghost"
                      onClick={() => workspace.removeLiteratureFromProject(record.id, project.id)}
                    >
                      Remove from project
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title="No sample sources attached"
              description="Open the literature workspace to browse fictional sample records and add one to this project."
            >
              <Button asChild>
                <Link href="/dashboard/researchmate/literature">Browse sample literature</Link>
              </Button>
            </Empty>
          )}
        </Panel>
      )}

      {tab === 'methodology' && methodologyDraft && (
        <Panel>
          <SectionHeader
            title="Methodology"
            description="Edit the methodology outline for this sample project. Changes are stored locally."
          >
            <Button size="small" onClick={saveMethodology}>
              <Save size={14} aria-hidden="true" />
              Save methodology
            </Button>
          </SectionHeader>
          <div className="rm-form-grid">
            {(
              [
                ['design', 'Research design'],
                ['approach', 'Research approach'],
                ['population', 'Population'],
                ['sampling', 'Sampling technique'],
                ['dataCollection', 'Data collection methods'],
                ['dataAnalysis', 'Data analysis methods'],
              ] as const
            ).map(([key, label]) => (
              <FormField key={key} label={label} htmlFor={`rm-method-${key}`}>
                <Textarea
                  id={`rm-method-${key}`}
                  rows={3}
                  value={methodologyDraft[key]}
                  onChange={(event) =>
                    setMethodologyDraft({ ...methodologyDraft, [key]: event.target.value })
                  }
                />
              </FormField>
            ))}
          </div>
          <div className="rm-method-note">
            <Chip tone="neutral">Academic reminder</Chip>
            <p>
              Methodology choices should be justified in relation to your research questions, ethics
              approval and available data. This workspace does not validate academic rigor.
            </p>
          </div>
        </Panel>
      )}

      {tab === 'notes' && (
        <Panel>
          <SectionHeader
            title="Research notes"
            description="Capture reading notes, method ideas and observations in this sample project."
          >
            <Button size="small" onClick={openNewNote}>
              <Plus size={14} aria-hidden="true" />
              New note
            </Button>
          </SectionHeader>
          <div className="rm-toolbar-row">
            <div className="rm-search-field">
              <Search size={16} aria-hidden="true" />
              <Input
                aria-label="Search research notes"
                placeholder="Search notes"
                value={noteSearch}
                onChange={(event) => setNoteSearch(event.target.value)}
              />
              {noteSearch && (
                <button
                  type="button"
                  aria-label="Clear note search"
                  onClick={() => setNoteSearch('')}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          {filteredNotes.length ? (
            <div className="rm-notes-grid">
              {filteredNotes.map((note) => (
                <article
                  className={note.pinned ? 'rm-note-card rm-note-pinned' : 'rm-note-card'}
                  key={note.id}
                >
                  <div className="rm-note-head">
                    <Chip tone="neutral">{note.category}</Chip>
                    <div className="rm-row-actions">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`${note.pinned ? 'Unpin' : 'Pin'} note: ${note.title}`}
                        onClick={() =>
                          workspace.updateNote(project.id, { ...note, pinned: !note.pinned })
                        }
                      >
                        {note.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Edit note: ${note.title}`}
                        onClick={() => openEditNote(note)}
                      >
                        <Pencil size={15} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Delete note: ${note.title}`}
                        onClick={() => setDeleteNoteId(note.id)}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </div>
                  <h3>{note.title}</h3>
                  <p>{note.body}</p>
                  <small>Updated {formatDate(note.updatedAt)}</small>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title={noteSearch ? 'No notes match your search' : 'No research notes yet'}
              description={
                noteSearch
                  ? 'Try a different word or clear the search.'
                  : 'Add a note to record reading observations and method ideas.'
              }
            >
              {noteSearch ? (
                <Button variant="secondary" onClick={() => setNoteSearch('')}>
                  Clear search
                </Button>
              ) : (
                <Button onClick={openNewNote}>New note</Button>
              )}
            </Empty>
          )}
        </Panel>
      )}

      {tab === 'documents' && (
        <Panel>
          <SectionHeader
            title="Project documents"
            description="Sample document records associated with this project."
          />
          {project.documents.length ? (
            <div className="rm-table-wrap">
              <table className="rm-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Last modified</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {project.documents.map((document) => (
                    <tr key={document.id}>
                      <td>
                        <strong>{document.title}</strong>
                      </td>
                      <td>{document.type}</td>
                      <td>
                        <Chip tone={document.status === 'Final' ? 'green' : 'neutral'}>
                          {document.status}
                        </Chip>
                      </td>
                      <td>{formatDate(document.updatedAt)}</td>
                      <td>
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => setPreviewDocument(document)}
                        >
                          Open preview
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No documents in this project"
              description="Documents you create for this sample project will appear here."
            />
          )}
        </Panel>
      )}

      {tab === 'assistant' && (
        <div className="rm-assistant-page">
          <ResearchMateAssistantPanel
            contextLabel={`${project.title} (${project.field})`}
            suggestions={[
              'Refine research objectives.',
              'Improve research questions.',
              'Explain methodology.',
              'Summarise saved literature.',
              'Identify research gaps.',
              'Suggest possible chapter structures.',
            ]}
          />
          <Panel>
            <SectionHeader
              title="What this panel will support"
              description="The future assistant will use the existing EduPilot AI provider gateway and knowledge layer."
            />
            <ul className="rm-check-list">
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                Project-scoped explanations of methodology choices.
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                Summaries grounded only in authorised project literature.
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                Feedback that flags uncertainty instead of inventing sources.
              </li>
            </ul>
            <p className="rm-muted">
              No assistant request is sent from this preview. ResearchMate does not create a second
              AI gateway or bypass EduPilot authorization boundaries.
            </p>
          </Panel>
        </div>
      )}

      <Dialog open={questionOpen} onOpenChange={setQuestionOpen}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>
            {editingQuestion ? 'Edit research question' : 'Add a research question'}
          </DialogTitle>
          <DialogDescription>
            Primary questions guide the study; secondary questions break it into manageable parts.
          </DialogDescription>
          <FormField label="Question *" htmlFor="rm-question-text" error={questionError}>
            <Textarea
              id="rm-question-text"
              rows={3}
              value={questionText}
              aria-invalid={Boolean(questionError)}
              onChange={(event) => setQuestionText(event.target.value)}
            />
          </FormField>
          <FormField label="Question type" htmlFor="rm-question-kind">
            <Select
              id="rm-question-kind"
              value={questionKind}
              onChange={(event) => setQuestionKind(event.target.value as ResearchQuestion['kind'])}
            >
              <option value="primary">Primary</option>
              <option value="secondary">Secondary</option>
            </Select>
          </FormField>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setQuestionOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveQuestion}>Save question</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Share this sample project</DialogTitle>
          <DialogDescription>
            Sharing is not connected in this frontend preview. No link has been created and no
            project data has been sent anywhere.
          </DialogDescription>
          <div className="rm-doc-preview">
            <Share2 size={22} aria-hidden="true" />
            <div>
              <strong>Collaboration requires the future NestJS service</strong>
              <span>Project sharing will respect student authorization boundaries.</span>
            </div>
          </div>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setShareOpen(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={optionsOpen} onOpenChange={setOptionsOpen}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Project options</DialogTitle>
          <DialogDescription>
            These local actions update only the fictional sample project stored in this browser.
          </DialogDescription>
          <div className="rm-dialog-actions rm-dialog-actions-start">
            <Button
              variant="secondary"
              onClick={() => {
                workspace.archiveProject(currentProject.id);
                setOptionsOpen(false);
              }}
            >
              Archive as completed
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                workspace.deleteProject(currentProject.id);
                setOptionsOpen(false);
                window.location.assign('/dashboard/researchmate');
              }}
            >
              Delete sample project
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>{editingNote ? 'Edit research note' : 'Create a research note'}</DialogTitle>
          <DialogDescription>
            Notes remain in this browser as fictional sample content. Do not enter real student
            data.
          </DialogDescription>
          <FormField label="Note title *" htmlFor="rm-note-title" error={noteError}>
            <Input
              id="rm-note-title"
              value={noteTitle}
              aria-invalid={Boolean(noteError)}
              onChange={(event) => setNoteTitle(event.target.value)}
            />
          </FormField>
          <FormField label="Category" htmlFor="rm-note-category">
            <Select
              id="rm-note-category"
              value={noteCategory}
              onChange={(event) => setNoteCategory(event.target.value as ResearchNote['category'])}
            >
              {noteCategories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Note content *" htmlFor="rm-note-body">
            <Textarea
              id="rm-note-body"
              rows={5}
              value={noteBody}
              onChange={(event) => setNoteBody(event.target.value)}
            />
          </FormField>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setNoteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveNote}>Save note</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteNoteId)} onOpenChange={(open) => !open && setDeleteNoteId(null)}>
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>Delete this research note?</DialogTitle>
          <DialogDescription>
            The note will be removed from this sample project in your browser. This cannot be
            undone.
          </DialogDescription>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setDeleteNoteId(null)}>
              Keep note
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteNoteId) workspace.deleteNote(project.id, deleteNoteId);
                setDeleteNoteId(null);
              }}
            >
              Delete note
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(previewDocument)}
        onOpenChange={(open) => !open && setPreviewDocument(null)}
      >
        <DialogContent className="dialog-content rm-dialog">
          <DialogTitle>{previewDocument?.title}</DialogTitle>
          <DialogDescription>
            Frontend preview only. This sample document has no stored file content and cannot be
            downloaded yet.
          </DialogDescription>
          <div className="rm-doc-preview">
            <FileText size={22} aria-hidden="true" />
            <div>
              <strong>{previewDocument?.type} document</strong>
              <span>Status: {previewDocument?.status}</span>
              <span>
                Last modified: {previewDocument ? formatDate(previewDocument.updatedAt) : ''}
              </span>
            </div>
          </div>
          <div className="rm-dialog-actions">
            <Button variant="secondary" onClick={() => setPreviewDocument(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ResearchMateLayout>
  );
}
