import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataLabProvider } from '@/features/datalab/datalab-context';
import { DataLabDashboard } from '@/features/datalab/components/datalab-dashboard';
import { DataLabUpload } from '@/features/datalab/components/datalab-upload';
import { DataLabExplorer } from '@/features/datalab/components/datalab-explorer';
import { DataLabAnalysis } from '@/features/datalab/components/datalab-analysis';
import { DataLabVisualizations } from '@/features/datalab/components/datalab-visualizations';
import { DataLabAiAnalyst } from '@/features/datalab/components/datalab-ai-analyst';
import { DataLabReports } from '@/features/datalab/components/datalab-reports';
import { parseCsv } from '@/features/datalab/csv';
import {
  chiSquareTest,
  confidenceInterval,
  independentTTest,
  linearRegression,
  oneWayAnova,
  pearsonCorrelation,
  summarize,
} from '@/features/datalab/statistics';
import { datalabDatasets } from '@/data/datalab';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/dashboard/datalab',
}));

function renderWithProvider(node: React.ReactNode) {
  return render(<DataLabProvider>{node}</DataLabProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  try {
    window.localStorage?.clear();
  } catch {
    // Preview storage is optional in jsdom.
  }
});

const performance = datalabDatasets.find((dataset) => dataset.id === 'dataset-performance')!;

describe('DataLab preview statistics', () => {
  it('computes descriptive statistics from the fictional sample data', () => {
    const examScores = performance.records.map((record) => Number(record.exam_score));
    const summary = summarize(examScores);
    expect(summary.count).toBe(16);
    expect(summary.mean).toBeCloseTo(67.625, 4);
    expect(summary.median).toBeCloseTo(68, 4);
    expect(summary.min).toBe(43);
    expect(summary.max).toBe(90);
    expect(summary.stdDev).toBeGreaterThan(0);
  });

  it('computes correlation, regression, t-test, ANOVA, chi-square and confidence intervals', () => {
    const x = performance.records.map((record) => Number(record.study_hours));
    const y = performance.records.map((record) => Number(record.exam_score));
    const correlation = pearsonCorrelation(x, y);
    expect(correlation.r).toBeGreaterThan(0.9);
    expect(correlation.direction).toBe('Positive');

    const regression = linearRegression(x, y);
    expect(regression).not.toBeNull();
    expect(regression!.rSquared).toBeGreaterThan(0.85);

    const science = performance.records
      .filter((record) => record.department === 'Computer Science')
      .map((record) => Number(record.exam_score));
    const arts = performance.records
      .filter((record) => record.department === 'Education')
      .map((record) => Number(record.exam_score));
    const tTest = independentTTest(science, arts);
    expect(tTest).not.toBeNull();
    expect(tTest!.df).toBe(science.length + arts.length - 2);

    const anova = oneWayAnova([
      { label: 'Computer Science', values: science },
      { label: 'Education', values: arts },
      {
        label: 'Engineering',
        values: performance.records
          .filter((record) => record.department === 'Engineering')
          .map((record) => Number(record.exam_score)),
      },
    ]);
    expect(anova).not.toBeNull();
    expect(anova!.groupMeans).toHaveLength(3);

    const interval = confidenceInterval(y, 0.95);
    expect(interval).not.toBeNull();
    expect(interval!.lower).toBeLessThan(interval!.mean);
    expect(interval!.upper).toBeGreaterThan(interval!.mean);

    const chiSquare = chiSquareTest(
      [
        { label: 'CS', counts: [4, 2] },
        { label: 'Education', counts: [1, 5] },
      ],
      ['High', 'Low'],
    );
    expect(chiSquare).not.toBeNull();
    expect(chiSquare!.df).toBe(1);
    expect(chiSquare!.pValue).toBeGreaterThanOrEqual(0);
    expect(chiSquare!.pValue).toBeLessThanOrEqual(1);
  });

  it('parses local CSV content, infers types and tracks missing values', () => {
    const csv = 'name,score,pass\nAda,91,true\nBola,,false\nChere,78,true\n';
    const parsed = parseCsv(csv);
    expect(parsed.columns.map((column) => column.type)).toEqual(['text', 'integer', 'boolean']);
    expect(parsed.records).toHaveLength(3);
    expect(parsed.records[1]!.score).toBeNull();
    expect(parsed.records[0]!.pass).toBe(true);
    expect(parsed.errors).toEqual([]);
  });

  it('rejects CSV input without a data row', () => {
    expect(parseCsv('just,a,header').errors[0]).toMatch(/header row and at least one data row/i);
  });
});

describe('DataLab frontend preview pages', () => {
  it('renders the dashboard with datasets and marks AI as disconnected', () => {
    renderWithProvider(<DataLabDashboard />);
    expect(screen.getByRole('heading', { level: 1, name: 'DataLab' })).toBeInTheDocument();
    expect(screen.getAllByText('Student Academic Performance').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/No AI, upload, database or report-export service/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/AI analysis is not connected/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Upload Dataset' })).toHaveAttribute(
      'href',
      '/dashboard/datalab/upload',
    );
  });

  it('validates unsupported uploads and imports a local CSV file', async () => {
    renderWithProvider(<DataLabUpload />);
    const input = screen.getByLabelText('Choose a dataset file');
    const unsupported = new File(['hello'], 'notes.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [unsupported] } });
    expect(await screen.findByText(/not supported in preview mode/i)).toBeInTheDocument();

    const csv = new File(['name,score\nAda,91\nBola,78\n'], 'scores.csv', { type: 'text/csv' });
    fireEvent.change(input, { target: { files: [csv] } });
    expect(await screen.findByText('Dataset preview')).toBeInTheDocument();
    expect(screen.getAllByText('score').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Import dataset' }));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(
        expect.stringMatching(/^\/dashboard\/datalab\/datasets\//),
      ),
    );
  });

  it('searches, filters, sorts and transforms sample records in the explorer', async () => {
    renderWithProvider(<DataLabExplorer datasetId="dataset-performance" />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Student Academic Performance' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search dataset records'), {
      target: { value: 'S-007' },
    });
    expect(screen.getByText('S-007')).toBeInTheDocument();
    expect(screen.queryByText('S-001')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Transformations' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply transformation' }));
    expect(await screen.findByText(/No duplicate records were found/i)).toBeInTheDocument();
  });

  it('runs a deterministic summary and saves the analysis', async () => {
    renderWithProvider(<DataLabAnalysis />);
    fireEvent.click(screen.getByRole('button', { name: /Run sample analysis/i }));
    expect(await screen.findByText('Summary statistics: study_hours')).toBeInTheDocument();
    expect(screen.getByText('12.9375')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save analysis' }));
    expect(await screen.findByText(/Saved this analysis/i)).toBeInTheDocument();
  });

  it('validates analysis configuration before computing', async () => {
    renderWithProvider(<DataLabAnalysis />);
    fireEvent.click(screen.getByRole('tab', { name: /Inferential/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Independent samples t-test' }));
    fireEvent.click(screen.getByRole('button', { name: 'Run analysis' }));
    expect(
      await screen.findByText(/Choose a numeric variable and a grouping variable/i),
    ).toBeInTheDocument();
  });

  it('configures and saves a visualization', async () => {
    renderWithProvider(<DataLabVisualizations />);
    fireEvent.change(screen.getByLabelText('Chart title'), {
      target: { value: 'Attendance by department' },
    });
    fireEvent.change(screen.getByLabelText('X-axis variable'), {
      target: { value: 'department' },
    });
    fireEvent.change(screen.getByLabelText('Y-axis variable'), {
      target: { value: 'exam_score' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save chart' }));
    expect(await screen.findByText(/Saved "Attendance by department"/i)).toBeInTheDocument();
    expect(screen.getAllByText('Attendance by department').length).toBeGreaterThan(0);
  });

  it('stores analyst questions locally without fabricating AI answers', async () => {
    renderWithProvider(<DataLabAiAnalyst />);
    fireEvent.change(screen.getByLabelText('Ask a question about the selected dataset'), {
      target: { value: 'Summarise this dataset.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save question' }));
    expect(await screen.findByText(/Saved your question locally/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/AI Data Analyst is not connected in this frontend preview/i).length,
    ).toBeGreaterThan(0);
  });

  it('edits report sections, toggles inclusion and previews the report', async () => {
    renderWithProvider(<DataLabReports />);
    const editor = await screen.findByLabelText('Introduction content');
    fireEvent.change(editor, { target: { value: 'Edited introduction text.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/Saved "/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.getByText('Edited introduction text.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /PDF \(pending\)/i })).toBeDisabled();
  });
});
