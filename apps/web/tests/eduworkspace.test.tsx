import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EduWorkspaceProvider } from '@/features/eduworkspace/eduworkspace-context';
import { EduWorkspaceDashboard } from '@/features/eduworkspace/components/eduworkspace-dashboard';
import { EduWorkspaceDocuments } from '@/features/eduworkspace/components/eduworkspace-documents';
import { EduWorkspaceDocumentEditor } from '@/features/eduworkspace/components/eduworkspace-document-editor';
import { EduWorkspaceNotes } from '@/features/eduworkspace/components/eduworkspace-notes';
import { EduWorkspaceTasks } from '@/features/eduworkspace/components/eduworkspace-tasks';
import { EduWorkspaceProjects } from '@/features/eduworkspace/components/eduworkspace-projects';
import { EduWorkspaceCalendar } from '@/features/eduworkspace/components/eduworkspace-calendar';
import { EduWorkspaceLibrary } from '@/features/eduworkspace/components/eduworkspace-library';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/dashboard/workspace',
}));

const createObjectUrlMock = vi.fn(() => 'blob:eduworkspace-preview');
const revokeObjectUrlMock = vi.fn(() => undefined);
let fetchMock: ReturnType<typeof vi.fn>;

vi.setConfig({ testTimeout: 20_000 });

function renderWithProvider(node: React.ReactNode) {
  return render(<EduWorkspaceProvider>{node}</EduWorkspaceProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/dashboard/workspace');
  try {
    window.localStorage?.clear();
  } catch {
    // Preview storage is optional in jsdom.
  }
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  URL.createObjectURL = createObjectUrlMock;
  URL.revokeObjectURL = revokeObjectUrlMock;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('EduWorkspace frontend preview', () => {
  it('renders the dashboard with sample disclosures, quick actions and disconnected AI suggestions', () => {
    renderWithProvider(<EduWorkspaceDashboard />);

    expect(screen.getByRole('heading', { level: 1, name: 'EduWorkspace' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Everything you need to stay organized and productive.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      /fictional sample data stored in this browser only/i,
    );
    expect(screen.getByRole('link', { name: 'Create Document' })).toHaveAttribute(
      'href',
      '/dashboard/workspace/documents?new=1',
    );
    expect(screen.getByRole('link', { name: /Create Academic Project/ })).toHaveAttribute(
      'href',
      '/dashboard/workspace/projects?new=1',
    );
    expect(
      screen.getByText(/Workspace overview with 6 sample documents and 6 sample tasks/),
    ).toBeInTheDocument();
    expect(screen.getByText(/AI assistance is not connected/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Organize my tasks for this week' })).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates folders and documents, searches, filters and toggles stars locally', async () => {
    renderWithProvider(<EduWorkspaceDocuments />);

    fireEvent.click(screen.getByRole('button', { name: 'New folder' }));
    const folderDialog = screen.getByRole('dialog');
    fireEvent.change(within(folderDialog).getByLabelText('Folder name *'), {
      target: { value: 'Thesis Drafts' },
    });
    fireEvent.click(within(folderDialog).getByRole('button', { name: 'Create folder' }));
    expect(await screen.findByRole('button', { name: /^Thesis Drafts/ })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Created the folder "Thesis Drafts"');

    fireEvent.click(screen.getByRole('button', { name: 'Create Document' }));
    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText('Document title *'), {
      target: { value: 'Research methods reflection' },
    });
    fireEvent.click(within(createDialog).getByRole('radio', { name: /Research Paper/ }));
    fireEvent.click(within(createDialog).getByRole('button', { name: 'Create and open' }));
    expect(router.push).toHaveBeenCalledWith(
      expect.stringMatching(/^\/dashboard\/workspace\/documents\/document-/),
    );

    const search = screen.getByLabelText('Search documents');
    fireEvent.change(search, { target: { value: 'Algorithm Analysis' } });
    expect(screen.getByText('CSC 301 - Algorithm Analysis Assignment')).toBeInTheDocument();
    expect(
      screen.queryByText('Research Proposal: Student Productivity Tools'),
    ).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'no matching document' } });
    expect(screen.getByText('No documents match this view')).toBeInTheDocument();

    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(screen.getByRole('tab', { name: 'All Documents' }));
    const starButton = screen
      .getAllByRole('button', { name: /^Star / })
      .find((button) => !button.getAttribute('aria-label')?.includes('unavailable'));
    expect(starButton).toBeDefined();
    fireEvent.click(starButton!);
    expect(screen.getAllByRole('button', { name: /^Unstar / }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Shared With Me' }));
    expect(screen.getByText('SIWES Company Profile Summary')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('edits documents with prefix replacement, undo/redo, preview, save and local TXT export', async () => {
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    renderWithProvider(<EduWorkspaceDocumentEditor documentId="doc-research-proposal" />);

    const textarea = screen.getByLabelText('Document content');
    expect((textarea as HTMLTextAreaElement).value).toContain('# Research Proposal');
    const styleSelect = screen.getByLabelText('Paragraph style');

    textarea.focus();
    (textarea as HTMLTextAreaElement).setSelectionRange(0, 0);
    fireEvent.change(styleSelect, { target: { value: 'h2' } });
    expect((textarea as HTMLTextAreaElement).value.startsWith('## Research Proposal')).toBe(true);

    textarea.focus();
    (textarea as HTMLTextAreaElement).setSelectionRange(0, 0);
    fireEvent.change(styleSelect, { target: { value: 'paragraph' } });
    expect((textarea as HTMLTextAreaElement).value.startsWith('Research Proposal')).toBe(true);
    expect((textarea as HTMLTextAreaElement).value.startsWith('#')).toBe(false);

    fireEvent.change(textarea, { target: { value: '~~old~~\nNew paragraph' } });
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect((textarea as HTMLTextAreaElement).value).toContain('Research Proposal');
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(textarea).toHaveValue('~~old~~\nNew paragraph');

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Saved locally')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Saved to this browser preview');

    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.getByText('old').tagName).toBe('S');

    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    const exportDialog = screen.getByRole('dialog');
    expect(within(exportDialog).getByRole('button', { name: /PDF \(\.pdf\)/ })).toBeDisabled();
    expect(
      within(exportDialog).getByRole('button', { name: /Word document \(\.docx\)/ }),
    ).toBeDisabled();
    fireEvent.click(within(exportDialog).getByRole('button', { name: /Plain text \(\.txt\)/ }));
    expect(createObjectUrlMock).toHaveBeenCalled();
    expect(revokeObjectUrlMock).toHaveBeenCalled();
    expect(anchorClick).toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Exported');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('handles a missing document without throwing or requesting a backend', () => {
    renderWithProvider(<EduWorkspaceDocumentEditor documentId="missing-document" />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Document not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to documents' })).toHaveAttribute(
      'href',
      '/dashboard/workspace/documents',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates, edits, pins, searches, deletes and restores notes locally', async () => {
    renderWithProvider(<EduWorkspaceNotes />);

    fireEvent.click(screen.getByRole('button', { name: 'New Note' }));
    await waitFor(() => expect(screen.getByLabelText('Note title')).toHaveValue('Untitled note'));
    fireEvent.change(screen.getByLabelText('Note title'), {
      target: { value: 'My database note' },
    });
    fireEvent.change(screen.getByLabelText('Note content'), {
      target: { value: 'Normalisation removes transitive dependencies.' },
    });
    fireEvent.change(screen.getByLabelText('Tags (comma separated)'), {
      target: { value: 'database, revision' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    expect(screen.getByRole('status')).toHaveTextContent('Note saved in this browser preview');
    expect(screen.getByRole('button', { name: /My database note/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pin note' }));
    expect(screen.getByRole('button', { name: 'Unpin note' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Note pinned.');

    fireEvent.change(screen.getByLabelText('Search notes'), {
      target: { value: 'My database note' },
    });
    expect(screen.getByRole('button', { name: /My database note/ })).toBeInTheDocument();
    expect(screen.queryByText('Hypothesis testing quick reference')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete note' }));
    const deleteDialog = screen.getByRole('dialog');
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Delete note' }));
    expect(screen.getByRole('status')).toHaveTextContent('Moved to Recently Deleted.');

    fireEvent.click(screen.getByRole('button', { name: /Recently Deleted/ }));
    expect(screen.getByText('My database note')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(screen.getByRole('status')).toHaveTextContent('Restored "My database note".');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates, completes and reopens tasks across list, board and calendar views', async () => {
    renderWithProvider(<EduWorkspaceTasks />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Task' }));
    const taskDialog = screen.getByRole('dialog');
    fireEvent.change(within(taskDialog).getByLabelText('Task title *'), {
      target: { value: 'Draft seminar reflection' },
    });
    fireEvent.change(within(taskDialog).getByLabelText('Associated project'), {
      target: { value: 'project-final-year' },
    });
    fireEvent.click(within(taskDialog).getByRole('button', { name: 'Create task' }));
    expect(await screen.findByText('Draft seminar reflection')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Created "Draft seminar reflection" in this browser preview.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Complete Draft seminar reflection' }));
    expect(screen.getByRole('status')).toHaveTextContent('Completed "Draft seminar reflection".');
    fireEvent.click(screen.getByRole('button', { name: 'Reopen Draft seminar reflection' }));
    expect(screen.getByRole('status')).toHaveTextContent('Reopened "Draft seminar reflection".');

    fireEvent.click(screen.getByRole('button', { name: 'Board view' }));
    expect(screen.getByRole('button', { name: 'Board view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.change(screen.getByLabelText('Move Draft seminar reflection to another status'), {
      target: { value: 'In Progress' },
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Moved "Draft seminar reflection" to In Progress.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Calendar view' }));
    expect(screen.getByText('Next 14 days')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));

    fireEvent.click(screen.getByRole('tab', { name: /Assignments \(/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Assignment' }));
    const assignmentDialog = screen.getByRole('dialog');
    fireEvent.change(within(assignmentDialog).getByLabelText('Assignment title *'), {
      target: { value: 'Database coursework essay' },
    });
    fireEvent.change(within(assignmentDialog).getByLabelText('Course or subject *'), {
      target: { value: 'CSC 302' },
    });
    fireEvent.click(within(assignmentDialog).getByRole('button', { name: 'Add assignment' }));
    expect(await screen.findByText('Database coursework essay')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Submission status for Database coursework essay'), {
      target: { value: 'Submitted' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('Submission status updated to Submitted.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('prefills a new task from the project deep link', async () => {
    window.history.replaceState(
      {},
      '',
      '/dashboard/workspace/tasks?new=1&project=project-final-year',
    );
    renderWithProvider(<EduWorkspaceTasks />);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Associated project')).toHaveValue('project-final-year');
    expect(within(dialog).getByLabelText('Task title *')).toHaveValue('');
  });

  it('creates and edits projects, tracks milestones and links documents, notes and resources', async () => {
    renderWithProvider(<EduWorkspaceProjects />);

    fireEvent.click(screen.getByRole('button', { name: 'Create Project' }));
    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText('Project name *'), {
      target: { value: 'Capstone literature review' },
    });
    fireEvent.change(within(createDialog).getByLabelText('Objectives (one per line)'), {
      target: { value: 'Review ten sources\nDraft the synthesis matrix' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: 'Create project' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Capstone literature review' }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('New milestone'), {
      target: { value: 'Draft outline' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add milestone' }));
    expect(await screen.findByText('Draft outline')).toBeInTheDocument();
    const milestoneToggle = screen.getByRole('button', {
      name: 'Complete milestone Draft outline',
    });
    expect(milestoneToggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(milestoneToggle);
    expect(screen.getByRole('button', { name: 'Reopen milestone Draft outline' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('100%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit project' }));
    const editDialog = screen.getByRole('dialog');
    fireEvent.change(within(editDialog).getByLabelText('Project name *'), {
      target: { value: 'Updated capstone review' },
    });
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Save project' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Updated capstone review' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Documents' }));
    fireEvent.click(screen.getByRole('button', { name: 'Link document' }));
    const documentDialog = screen.getByRole('dialog');
    expect(within(documentDialog).getByLabelText('Document')).toHaveValue('doc-study-plan');
    fireEvent.click(within(documentDialog).getByRole('button', { name: 'Link document' }));
    expect(
      await screen.findByText('Semester Study Plan and Revision Checklist'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Link note' }));
    const noteDialog = screen.getByRole('dialog');
    expect(within(noteDialog).getByLabelText('Note')).toHaveValue('note-hypothesis');
    fireEvent.click(within(noteDialog).getByRole('button', { name: 'Link note' }));
    expect(await screen.findByText('Hypothesis testing quick reference')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Resources' }));
    fireEvent.click(screen.getByRole('button', { name: 'Link resource' }));
    const resourceDialog = screen.getByRole('dialog');
    expect(within(resourceDialog).getByLabelText('Resource')).toHaveValue(
      'resource-course-outline',
    );
    fireEvent.click(within(resourceDialog).getByRole('button', { name: 'Link resource' }));
    expect(await screen.findByText('CSC 301 course outline.txt')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('initialises cross-module project identifiers without fetching other modules', async () => {
    renderWithProvider(<EduWorkspaceProjects />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Open workspace' })[0]!);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Final Year Research Project' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Integration links' }));
    const linkDialog = screen.getByRole('dialog');
    expect(within(linkDialog).getByLabelText('ResearchMate project reference')).toHaveValue(
      'research-project-01',
    );
    expect(within(linkDialog).getByLabelText('DataLab dataset reference')).toHaveValue(
      'dataset-performance',
    );
    fireEvent.change(within(linkDialog).getByLabelText('DataLab report reference'), {
      target: { value: 'report-sample-01' },
    });
    fireEvent.click(within(linkDialog).getByRole('button', { name: 'Save references' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Integration reference identifiers saved in this browser preview.',
    );
    expect(screen.getByText(/DataLab report: report-sample-01/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('adds calendar events, navigates views, filters categories and completes study sessions', async () => {
    renderWithProvider(<EduWorkspaceCalendar />);

    expect(screen.getByRole('tab', { name: 'Month' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('grid')).toBeInTheDocument();
    const firstMonthLabel = screen.getByRole('grid').getAttribute('aria-label');
    fireEvent.click(screen.getByRole('button', { name: 'Next period' }));
    expect(screen.getByRole('grid').getAttribute('aria-label')).not.toBe(firstMonthLabel);
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));

    fireEvent.click(screen.getByRole('button', { name: 'Add Event' }));
    const eventDialog = screen.getByRole('dialog');
    fireEvent.change(within(eventDialog).getByLabelText('Event title *'), {
      target: { value: 'Tutorial planning block' },
    });
    fireEvent.click(within(eventDialog).getByRole('button', { name: 'Add event' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Added "Tutorial planning block" to the local calendar.',
    );
    expect(
      within(screen.getByRole('grid')).getByRole('button', {
        name: /Tutorial planning block/,
      }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter event categories'), {
      target: { value: 'Study Session' },
    });
    expect(
      within(screen.getByRole('grid')).queryByRole('button', {
        name: /Tutorial planning block/,
      }),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter event categories'), {
      target: { value: 'All' },
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Week' }));
    expect(screen.getByRole('tab', { name: 'Week' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Day' }));
    expect(screen.getByRole('button', { name: 'Add to day' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Agenda' }));
    expect(screen.getByRole('heading', { name: 'Upcoming agenda' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Mark done' })[0]!);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Study session marked complete in preview.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('validates local uploads, previews text, adds resources and manages folders', async () => {
    renderWithProvider(<EduWorkspaceLibrary />);

    fireEvent.click(screen.getByRole('button', { name: 'Upload Resource' }));
    const uploadDialog = screen.getByRole('dialog');
    const input = within(uploadDialog).getByLabelText('Browse files');

    fireEvent.change(input, {
      target: { files: [new File(['binary'], 'archive.zip', { type: 'application/zip' })] },
    });
    expect(await within(uploadDialog).findByText(/Unsupported format/)).toBeInTheDocument();

    fireEvent.change(input, {
      target: { files: [new File(['Local study notes'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(
      await within(uploadDialog).findByText(/Text preview available locally/),
    ).toBeInTheDocument();
    fireEvent.click(within(uploadDialog).getByRole('button', { name: 'Preview' }));
    const dialogs = screen.getAllByRole('dialog');
    const previewDialog = dialogs[dialogs.length - 1]!;
    expect(within(previewDialog).getByText('Local study notes')).toBeInTheDocument();
    fireEvent.click(within(previewDialog).getByRole('button', { name: 'Close preview' }));

    const activeUploadDialog = screen.getByRole('dialog');
    fireEvent.click(within(activeUploadDialog).getByRole('button', { name: /Add 1 to library/ }));
    expect(await screen.findByText(/Added 1 local file/)).toBeInTheDocument();
    expect(screen.getByText('notes.txt')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'New folder' }));
    const folderDialog = screen.getByRole('dialog');
    fireEvent.change(within(folderDialog).getByLabelText('Folder name *'), {
      target: { value: 'Preview folder' },
    });
    fireEvent.click(within(folderDialog).getByRole('button', { name: 'Create folder' }));
    expect(await screen.findByRole('button', { name: /^Preview folder/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Rename folder Preview folder' }));
    const renameDialog = screen.getByRole('dialog');
    fireEvent.change(within(renameDialog).getByLabelText('Folder name *'), {
      target: { value: 'Renamed folder' },
    });
    fireEvent.click(within(renameDialog).getByRole('button', { name: 'Save folder' }));
    expect(await screen.findByRole('button', { name: /^Renamed folder/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete folder Renamed folder' }));
    const confirmDialog = screen.getByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Delete folder' }));
    expect(
      await screen.findByText('Folder deleted; its files are now unfiled.'),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('previews local images and revokes temporary object URLs when files are removed', async () => {
    renderWithProvider(<EduWorkspaceLibrary />);

    fireEvent.click(screen.getByRole('button', { name: 'Upload Resource' }));
    const uploadDialog = screen.getByRole('dialog');
    const image = new File([new Uint8Array([1, 2, 3])], 'poster.png', { type: 'image/png' });
    fireEvent.change(within(uploadDialog).getByLabelText('Browse files'), {
      target: { files: [image] },
    });
    expect(await within(uploadDialog).findByText(/Image preview available/)).toBeInTheDocument();
    await waitFor(() => expect(createObjectUrlMock).toHaveBeenCalledWith(image));

    fireEvent.click(within(uploadDialog).getByRole('button', { name: 'Preview' }));
    const dialogs = screen.getAllByRole('dialog');
    const previewDialog = dialogs[dialogs.length - 1]!;
    expect(
      within(previewDialog).getByRole('img', { name: 'Local preview of poster.png' }),
    ).toHaveAttribute('src', 'blob:eduworkspace-preview');
    fireEvent.click(within(previewDialog).getByRole('button', { name: 'Close preview' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remove poster.png' }));
    await waitFor(() =>
      expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:eduworkspace-preview'),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
