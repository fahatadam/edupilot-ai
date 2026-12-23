import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResearchMateProvider } from '@/features/researchmate/researchmate-context';
import { ResearchMateDashboard } from '@/features/researchmate/components/researchmate-dashboard';
import { ResearchMateNewProject } from '@/features/researchmate/components/researchmate-new-project';
import { ResearchMateWorkspace } from '@/features/researchmate/components/researchmate-workspace';
import { ResearchMateLiterature } from '@/features/researchmate/components/researchmate-literature';
import { ResearchMateCitations } from '@/features/researchmate/components/researchmate-citations';
import { ResearchMateProposal } from '@/features/researchmate/components/researchmate-proposal';
import { ResearchMateHistory } from '@/features/researchmate/components/researchmate-history';
import { formatReference } from '@/features/researchmate/citation-format';
import type { ReferenceRecord } from '@/types/researchmate';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/dashboard/researchmate',
}));

const sampleReference: ReferenceRecord = {
  id: 'test-ref',
  type: 'Journal article',
  title: 'A sample reference title',
  authors: ['Ada, A.', 'Bello, B.'],
  year: 2024,
  source: 'Sample Journal',
  volume: '4',
  issue: '2',
  pages: '10-20',
  addedAt: '2026-11-20T09:15:00Z',
  isSample: true,
};

function renderWithProvider(node: React.ReactNode) {
  return render(<ResearchMateProvider>{node}</ResearchMateProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  try {
    window.localStorage?.clear();
  } catch {
    // The preview provider treats storage as optional; jsdom may not expose it.
  }
});

describe('ResearchMate frontend preview', () => {
  it('renders the dashboard with sample projects and clearly marks AI as disconnected', () => {
    renderWithProvider(<ResearchMateDashboard />);
    expect(screen.getByRole('heading', { level: 1, name: 'ResearchMate' })).toBeInTheDocument();
    expect(
      screen.getAllByText('Responsible AI Reading Support for Undergraduate Researchers').length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(/AI assistance is not connected/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New Research Project' })).toHaveAttribute(
      'href',
      '/dashboard/researchmate/new',
    );
  });

  it('validates the project wizard and creates a local project', async () => {
    renderWithProvider(<ResearchMateNewProject />);
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(await screen.findByText('Enter a research title.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Research title *'), {
      target: { value: 'Student research project' },
    });
    fireEvent.change(screen.getByLabelText('Research topic *'), {
      target: { value: 'Academic writing' },
    });
    fireEvent.change(screen.getByLabelText('Department *'), {
      target: { value: 'Education' },
    });
    fireEvent.change(screen.getByLabelText('Research description *'), {
      target: { value: 'A sample description for testing.' },
    });
    fireEvent.change(screen.getByLabelText('Research objectives *'), {
      target: { value: 'Objective one\nObjective two' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    fireEvent.change(screen.getByLabelText('Research methodology *'), {
      target: { value: 'Qualitative interviews.' },
    });
    fireEvent.change(screen.getByLabelText('Research scope *'), {
      target: { value: 'One university faculty.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    fireEvent.change(screen.getByLabelText('Main research question *'), {
      target: { value: 'How do students organise research notes?' },
    });
    fireEvent.change(screen.getByLabelText('Expected outcomes *'), {
      target: { value: 'A design checklist.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getAllByText('Review and create').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Create research project' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Create project' }));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(
        expect.stringMatching(/^\/dashboard\/researchmate\/projects\//),
      ),
    );
  });

  it('supports research questions, notes and methodology edits in the workspace', async () => {
    renderWithProvider(<ResearchMateWorkspace projectId="project-01" />);
    fireEvent.click(screen.getByRole('button', { name: 'Research Questions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add question' }));
    fireEvent.change(await screen.findByLabelText('Question *'), {
      target: { value: 'What helps students cite sources accurately?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save question' }));
    expect(
      await screen.findByText('What helps students cite sources accurately?'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Research Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'New note' }));
    fireEvent.change(await screen.findByLabelText('Note title *'), {
      target: { value: 'Reading note' },
    });
    fireEvent.change(screen.getByLabelText('Note content *'), {
      target: { value: 'A sample observation.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
    expect((await screen.findAllByText('Reading note')).length).toBeGreaterThan(0);
  });

  it('shows a not-found state for an unknown project', () => {
    renderWithProvider(<ResearchMateWorkspace projectId="missing-project" />);
    expect(screen.getByRole('heading', { name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to ResearchMate' })).toHaveAttribute(
      'href',
      '/dashboard/researchmate',
    );
  });

  it('filters sample literature, saves a record and labels sample metadata honestly', async () => {
    renderWithProvider(<ResearchMateLiterature />);
    expect(screen.getAllByText('Sample record').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('No verified DOI available for this sample record').length,
    ).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Search sample literature'), {
      target: { value: 'uncertainty' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(
      screen.getByText('Evaluating Uncertainty Communication in Academic AI Tutors'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('A Practical Guide to Mixed-Methods Research in Computing Education'),
    ).not.toBeInTheDocument();
    const saveButtons = screen.getAllByRole('button', { name: 'Save paper' });
    fireEvent.click(saveButtons[0]!);
    expect(screen.getAllByRole('button', { name: 'Saved' }).length).toBeGreaterThan(0);
  });

  it('adds a reference with adaptive form fields and switches citation style', async () => {
    renderWithProvider(<ResearchMateCitations />);
    fireEvent.click(screen.getByRole('button', { name: 'Add reference' }));
    fireEvent.change(await screen.findByLabelText('Title *'), {
      target: { value: 'A newly added sample reference' },
    });
    fireEvent.change(screen.getByLabelText('Authors *'), {
      target: { value: 'Author, A.; Writer, B.' },
    });
    fireEvent.change(screen.getByLabelText('Journal, book or source *'), {
      target: { value: 'Sample Source' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add reference' }));
    expect(await screen.findByText('A newly added sample reference')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Citation style'), { target: { value: 'IEEE' } });
    expect(screen.getAllByText(/Author, A\., Writer, B\./).length).toBeGreaterThan(0);
  });

  it('edits proposal content, updates word count and saves a draft', async () => {
    renderWithProvider(<ResearchMateProposal />);
    fireEvent.click(screen.getByRole('button', { name: 'Open proposal' }));
    const editor = await screen.findByLabelText('Background of the study content');
    fireEvent.change(editor, { target: { value: 'One two three four five' } });
    expect(screen.getAllByText('5 words').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/Saved "Responsible AI Reading Support/i)).toBeInTheDocument();
  });

  it('filters history and confirms clearing sample history', async () => {
    renderWithProvider(<ResearchMateHistory />);
    fireEvent.change(screen.getByLabelText('Search research history'), {
      target: { value: 'no matching activity' },
    });
    expect(screen.getByText('No activity matches')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset history filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Clear history' }));
    expect(await screen.findByText(/Cleared sample activity/i)).toBeInTheDocument();
  });

  it('formats references across the supported citation styles', () => {
    expect(formatReference(sampleReference, 'APA 7th')).toContain('Ada, A., Bello, B. (2024).');
    expect(formatReference(sampleReference, 'MLA')).toContain('Sample Journal, 2024');
    expect(formatReference(sampleReference, 'Harvard')).toContain(
      "(2024) 'A sample reference title'",
    );
    expect(formatReference(sampleReference, 'IEEE')).toContain('vol. 4, no. 2');
    expect(formatReference(sampleReference, 'Chicago')).toContain('(2024)');
  });
});
