'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BarChart3,
  BookmarkPlus,
  Check,
  Download,
  FileBarChart,
  FlaskConical,
  Info,
  MessageSquareText,
  Play,
  Trash2,
} from 'lucide-react';
import { Button, Select } from '@edupilot/ui';
import { Chip, Empty, FormField, Panel, SectionHeader } from '@/components/dashboard/primitives';
import { DataLabAssistantPanel, DataLabLayout } from '@/features/datalab/components/datalab-shell';
import { datalabIdentifier, useDataLab } from '@/features/datalab/datalab-context';
import { downloadTextFile } from '@/features/datalab/csv';
import {
  chiSquareTest,
  confidenceInterval,
  describePValue,
  frequencyDistribution,
  histogram,
  independentTTest,
  linearRegression,
  numericValues,
  oneWayAnova,
  pairedTTest,
  pearsonCorrelation,
  spearmanCorrelation,
  summarize,
} from '@/features/datalab/statistics';
import type { DataLabAnalysisRecord } from '@/types/datalab';

type AnalysisCategory = 'Descriptive' | 'Inferential' | 'Distribution';

const analysisTypes: Record<AnalysisCategory, string[]> = {
  Descriptive: ['Summary statistics', 'Frequency distribution', 'Confidence interval'],
  Inferential: [
    'Independent samples t-test',
    'Paired samples t-test',
    'One-way ANOVA',
    'Pearson correlation',
    'Spearman correlation',
    'Linear regression',
    'Chi-square test',
  ],
  Distribution: ['Histogram', 'Box plot summary', 'Outlier exploration'],
};

interface ComputedResult {
  title: string;
  datasetName: string;
  variables: string[];
  type: string;
  rows: { label: string; value: string }[];
  interpretation: string;
  assumptions: string[];
  chart: { label: string; value: number }[] | null;
}

function formatNumber(value: number | null | undefined, digits = 4) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(digits);
}

export function DataLabAnalysis() {
  const workspace = useDataLab();
  const datasets = workspace.state.datasets;
  const [datasetId, setDatasetId] = useState(
    workspace.state.activeDatasetId || datasets[0]?.id || '',
  );
  const dataset = datasets.find((item) => item.id === datasetId) ?? datasets[0];
  const [category, setCategory] = useState<AnalysisCategory>('Descriptive');
  const [analysisType, setAnalysisType] = useState('Summary statistics');
  const [variableA, setVariableA] = useState('');
  const [variableB, setVariableB] = useState('');
  const [groupVariable, setGroupVariable] = useState('');
  const [result, setResult] = useState<ComputedResult | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(null);

  const columns = dataset?.columns ?? [];
  const numericColumns = useMemo(
    () => columns.filter((column) => column.type === 'number' || column.type === 'integer'),
    [columns],
  );
  const textColumns = useMemo(
    () => columns.filter((column) => column.type === 'text' || column.type === 'boolean'),
    [columns],
  );

  function changeCategory(next: AnalysisCategory) {
    setCategory(next);
    setAnalysisType(analysisTypes[next][0] ?? '');
    setError('');
  }

  function changeDataset(nextId: string) {
    setDatasetId(nextId);
    setVariableA('');
    setVariableB('');
    setGroupVariable('');
    setResult(null);
    setError('');
  }

  function runAnalysis() {
    if (!dataset) return;
    setError('');
    setFeedback('');
    setActiveAnalysisId(null);
    const type = analysisType;
    const labelOf = (key: string) => columns.find((column) => column.name === key)?.name ?? key;

    try {
      if (type === 'Summary statistics') {
        const key = variableA || numericColumns[0]?.name;
        if (!key) {
          setError('Choose a numeric variable to summarise.');
          return;
        }
        const numeric = numericValues(dataset.records, key);
        if (!numeric.values.length) {
          setError('The selected variable has no numeric values.');
          return;
        }
        const summary = summarize(numeric.values, numeric.missing);
        setResult({
          title: `Summary statistics: ${labelOf(key)}`,
          datasetName: dataset.name,
          variables: [labelOf(key)],
          type,
          rows: [
            { label: 'Valid values (n)', value: String(summary.count) },
            { label: 'Missing values', value: String(summary.missing) },
            { label: 'Mean', value: formatNumber(summary.mean) },
            { label: 'Median', value: formatNumber(summary.median) },
            { label: 'Mode', value: formatNumber(summary.mode) },
            { label: 'Standard deviation', value: formatNumber(summary.stdDev) },
            { label: 'Variance', value: formatNumber(summary.variance) },
            { label: 'Minimum', value: formatNumber(summary.min) },
            { label: 'Q1', value: formatNumber(summary.q1) },
            { label: 'Q3', value: formatNumber(summary.q3) },
            { label: 'Maximum', value: formatNumber(summary.max) },
            { label: 'Range', value: formatNumber(summary.range) },
          ],
          interpretation: `The sample mean for ${labelOf(key)} is ${formatNumber(summary.mean, 2)} with a standard deviation of ${formatNumber(summary.stdDev, 2)} across ${summary.count} valid observations. This describes only the fictional sample and is not generalisable.`,
          assumptions: [
            'Descriptive statistics make no inferential claim about a wider population.',
            'Missing values are excluded from the calculation and reported separately.',
          ],
          chart: null,
        });
        return;
      }

      if (type === 'Frequency distribution') {
        const key = variableA || textColumns[0]?.name || columns[0]?.name;
        if (!key) {
          setError('Choose a variable to count.');
          return;
        }
        const bins = frequencyDistribution(
          dataset.records.map((record) => record[key] ?? null),
          10,
        );
        if (!bins.length) {
          setError('No values were available for that variable.');
          return;
        }
        setResult({
          title: `Frequency distribution: ${labelOf(key)}`,
          datasetName: dataset.name,
          variables: [labelOf(key)],
          type,
          rows: bins.map((bin) => ({
            label: bin.label,
            value: `${bin.count} (${bin.percent.toFixed(1)}%)`,
          })),
          interpretation: `The most frequent value of ${labelOf(key)} is "${bins[0]?.label}" with ${bins[0]?.count} occurrence(s).`,
          assumptions: ['Categories are counted exactly as recorded in the sample data.'],
          chart: bins.map((bin) => ({ label: bin.label, value: bin.count })),
        });
        return;
      }

      if (type === 'Confidence interval') {
        const key = variableA || numericColumns[0]?.name;
        if (!key) {
          setError('Choose a numeric variable.');
          return;
        }
        const interval = confidenceInterval(numericValues(dataset.records, key).values, 0.95);
        if (!interval) {
          setError('At least two numeric values are required for a confidence interval.');
          return;
        }
        setResult({
          title: `95% confidence interval: ${labelOf(key)}`,
          datasetName: dataset.name,
          variables: [labelOf(key)],
          type,
          rows: [
            { label: 'Sample mean', value: formatNumber(interval.mean) },
            { label: 'Lower bound', value: formatNumber(interval.lower) },
            { label: 'Upper bound', value: formatNumber(interval.upper) },
            { label: 'Margin of error', value: formatNumber(interval.margin) },
          ],
          interpretation: `Using a t distribution, the sample mean of ${labelOf(key)} is ${formatNumber(interval.mean, 2)}; the 95% interval is [${formatNumber(interval.lower, 2)}, ${formatNumber(interval.upper, 2)}]. This assumes the sample is representative, which fictional data is not.`,
          assumptions: [
            'The t-based interval assumes approximately normal data or a reasonable sample size.',
            'The dataset is fictional and cannot support inference about a real population.',
          ],
          chart: null,
        });
        return;
      }

      if (type === 'Independent samples t-test') {
        if (!variableA || !groupVariable) {
          setError('Choose a numeric variable and a grouping variable.');
          return;
        }
        const groups = [
          ...new Set(dataset.records.map((record) => String(record[groupVariable] ?? ''))),
        ].filter(Boolean);
        if (groups.length !== 2) {
          setError('Independent t-test needs a grouping variable with exactly two groups.');
          return;
        }
        const a: number[] = [];
        const b: number[] = [];
        for (const record of dataset.records) {
          const number = Number(record[variableA]);
          if (!Number.isFinite(number)) continue;
          if (String(record[groupVariable]) === groups[0]) a.push(number);
          else if (String(record[groupVariable]) === groups[1]) b.push(number);
        }
        const test = independentTTest(a, b);
        if (!test) {
          setError('At least two valid values in each group are required.');
          return;
        }
        setResult({
          title: `Independent samples t-test: ${labelOf(variableA)} by ${labelOf(groupVariable)}`,
          datasetName: dataset.name,
          variables: [labelOf(variableA), labelOf(groupVariable)],
          type,
          rows: [
            { label: `Mean (${groups[0]})`, value: formatNumber(test.meanA) },
            { label: `Mean (${groups[1]})`, value: formatNumber(test.meanB) },
            { label: 'Mean difference', value: formatNumber(test.meanDifference) },
            { label: 't statistic', value: formatNumber(test.t) },
            { label: 'Degrees of freedom', value: String(test.df) },
            { label: 'Two-tailed p-value', value: formatNumber(test.pValue) },
          ],
          interpretation: `Comparing ${groups[0]} and ${groups[1]}, the two-tailed independent samples t-test gives t(${test.df}) = ${formatNumber(test.t, 3)}, ${describePValue(test.pValue)}.`,
          assumptions: [
            'Independent observations and approximate normality within each group.',
            'The pooled-variance t-test assumes similar group variances; check that before relying on the result.',
            'Fictional sample data does not support real-world conclusions.',
          ],
          chart: [
            { label: groups[0] ?? 'Group 1', value: test.meanA },
            { label: groups[1] ?? 'Group 2', value: test.meanB },
          ],
        });
        return;
      }

      if (type === 'Paired samples t-test') {
        if (!variableA || !variableB) {
          setError('Choose the two numeric variables to compare.');
          return;
        }
        const test = pairedTTest(
          numericValues(dataset.records, variableA).values,
          numericValues(dataset.records, variableB).values,
        );
        if (!test) {
          setError('At least two complete paired numeric observations are required.');
          return;
        }
        setResult({
          title: `Paired samples t-test: ${labelOf(variableA)} vs ${labelOf(variableB)}`,
          datasetName: dataset.name,
          variables: [labelOf(variableA), labelOf(variableB)],
          type,
          rows: [
            { label: `Mean (${labelOf(variableA)})`, value: formatNumber(test.meanA) },
            { label: `Mean (${labelOf(variableB)})`, value: formatNumber(test.meanB) },
            { label: 'Mean difference', value: formatNumber(test.meanDifference) },
            { label: 't statistic', value: formatNumber(test.t) },
            { label: 'Degrees of freedom', value: String(test.df) },
            { label: 'Two-tailed p-value', value: formatNumber(test.pValue) },
          ],
          interpretation: `Across matched numeric positions, the mean difference is ${formatNumber(test.meanDifference, 3)} with t(${test.df}) = ${formatNumber(test.t, 3)}, ${describePValue(test.pValue)}.`,
          assumptions: [
            'Observations must be genuinely paired; values are paired by row order here.',
            'Differences should be approximately normally distributed.',
            'Fictional sample data does not support real-world conclusions.',
          ],
          chart: [
            { label: labelOf(variableA), value: test.meanA },
            { label: labelOf(variableB), value: test.meanB },
          ],
        });
        return;
      }

      if (type === 'One-way ANOVA') {
        if (!variableA || !groupVariable) {
          setError('Choose a numeric variable and a grouping variable.');
          return;
        }
        const groupMap = new Map<string, number[]>();
        for (const record of dataset.records) {
          const number = Number(record[variableA]);
          const group = String(record[groupVariable] ?? '');
          if (!group || !Number.isFinite(number)) continue;
          groupMap.set(group, [...(groupMap.get(group) ?? []), number]);
        }
        const groups = [...groupMap.entries()].map(([label, values]) => ({ label, values }));
        const test = oneWayAnova(groups);
        if (!test) {
          setError(
            'ANOVA requires at least two groups with valid values and non-zero within-group variance.',
          );
          return;
        }
        setResult({
          title: `One-way ANOVA: ${labelOf(variableA)} by ${labelOf(groupVariable)}`,
          datasetName: dataset.name,
          variables: [labelOf(variableA), labelOf(groupVariable)],
          type,
          rows: [
            ...test.groupMeans.map((group) => ({
              label: `Mean (${group.label}, n=${group.n})`,
              value: formatNumber(group.mean),
            })),
            { label: 'F statistic', value: formatNumber(test.f) },
            { label: 'df between groups', value: String(test.dfBetween) },
            { label: 'df within groups', value: String(test.dfWithin) },
            { label: 'p-value', value: formatNumber(test.pValue) },
          ],
          interpretation: `The one-way ANOVA comparing group means gives F(${test.dfBetween}, ${test.dfWithin}) = ${formatNumber(test.f, 3)}, ${describePValue(test.pValue)}.`,
          assumptions: [
            'Independent observations, approximately normal residuals and similar group variances.',
            'A significant F test does not identify which groups differ; a post-hoc test would be needed.',
            'Fictional sample data does not support real-world conclusions.',
          ],
          chart: test.groupMeans.map((group) => ({ label: group.label, value: group.mean })),
        });
        return;
      }

      if (type === 'Chi-square test') {
        if (!variableA || !variableB) {
          setError('Choose two categorical variables.');
          return;
        }
        const rowLabels = [
          ...new Set(dataset.records.map((record) => String(record[variableA] ?? ''))),
        ].filter(Boolean);
        const columnLabels = [
          ...new Set(dataset.records.map((record) => String(record[variableB] ?? ''))),
        ].filter(Boolean);
        if (rowLabels.length < 2 || columnLabels.length < 2) {
          setError('Chi-square test needs at least two categories for each variable.');
          return;
        }
        const rows = rowLabels.map((label) => ({
          label,
          counts: columnLabels.map(
            (column) =>
              dataset.records.filter(
                (record) =>
                  String(record[variableA] ?? '') === label &&
                  String(record[variableB] ?? '') === column,
              ).length,
          ),
        }));
        const test = chiSquareTest(rows, columnLabels);
        if (!test) {
          setError('No cross-tabulated counts were available.');
          return;
        }
        setResult({
          title: `Chi-square test: ${labelOf(variableA)} and ${labelOf(variableB)}`,
          datasetName: dataset.name,
          variables: [labelOf(variableA), labelOf(variableB)],
          type,
          rows: [
            ...rows.map((row) => ({
              label: row.label,
              value: columnLabels
                .map((label, index) => `${label}: ${row.counts[index]}`)
                .join(', '),
            })),
            { label: 'Chi-square statistic', value: formatNumber(test.chiSquare) },
            { label: 'Degrees of freedom', value: String(test.df) },
            { label: 'p-value', value: formatNumber(test.pValue) },
            { label: "Cramér's V", value: formatNumber(test.cramersV) },
          ],
          interpretation: `The chi-square test gives χ²(${test.df}) = ${formatNumber(test.chiSquare, 3)}, ${describePValue(test.pValue)}. Cramér's V is ${formatNumber(test.cramersV, 3)}.`,
          assumptions: [
            'Observation counts should be independent and expected counts should generally be at least 5.',
            'Small fictional samples often violate these assumptions; treat the result cautiously.',
          ],
          chart: null,
        });
        return;
      }

      if (type === 'Histogram' || type === 'Box plot summary' || type === 'Outlier exploration') {
        const key = variableA || numericColumns[0]?.name;
        if (!key) {
          setError('Choose a numeric variable.');
          return;
        }
        const numeric = numericValues(dataset.records, key);
        const summary = summarize(numeric.values, numeric.missing);
        if (!summary.count) {
          setError('The selected variable has no numeric values.');
          return;
        }
        const bins = histogram(numeric.values, 8);
        const rows =
          type === 'Histogram'
            ? bins.map((bin) => ({ label: bin.label, value: `${bin.count} record(s)` }))
            : type === 'Box plot summary'
              ? [
                  { label: 'Minimum', value: formatNumber(summary.min) },
                  { label: 'Q1', value: formatNumber(summary.q1) },
                  { label: 'Median', value: formatNumber(summary.median) },
                  { label: 'Q3', value: formatNumber(summary.q3) },
                  { label: 'Maximum', value: formatNumber(summary.max) },
                  { label: 'IQR', value: formatNumber(summary.iqr) },
                ]
              : [
                  { label: 'Potential outliers', value: String(summary.outliers.length) },
                  { label: 'Outlier values', value: summary.outliers.join(', ') || 'None' },
                  {
                    label: 'Lower fence (Q1 − 1.5×IQR)',
                    value: formatNumber((summary.q1 ?? 0) - 1.5 * (summary.iqr ?? 0)),
                  },
                  {
                    label: 'Upper fence (Q3 + 1.5×IQR)',
                    value: formatNumber((summary.q3 ?? 0) + 1.5 * (summary.iqr ?? 0)),
                  },
                ];
        setResult({
          title: `${type}: ${labelOf(key)}`,
          datasetName: dataset.name,
          variables: [labelOf(key)],
          type,
          rows,
          interpretation: `The distribution of ${labelOf(key)} spans ${formatNumber(summary.min, 2)} to ${formatNumber(summary.max, 2)} with a median of ${formatNumber(summary.median, 2)}. The 1.5 × IQR rule flags ${summary.outliers.length} potential outlier(s).`,
          assumptions: [
            'The 1.5 × IQR rule is a heuristic screening method, not a formal test.',
            'Outliers should be checked for data-entry errors before removal.',
          ],
          chart: bins.map((bin) => ({ label: bin.label, value: bin.count })),
        });
        return;
      }

      if (type === 'Pearson correlation' || type === 'Spearman correlation') {
        if (!variableA || !variableB) {
          setError('Choose two numeric variables.');
          return;
        }
        const x = numericValues(dataset.records, variableA).values;
        const y = numericValues(dataset.records, variableB).values;
        const correlation =
          type === 'Pearson correlation' ? pearsonCorrelation(x, y) : spearmanCorrelation(x, y);
        if (correlation.r === null) {
          setError(
            'Correlation could not be computed because one variable has no variance or too few paired values.',
          );
          return;
        }
        setResult({
          title: `${type}: ${labelOf(variableA)} and ${labelOf(variableB)}`,
          datasetName: dataset.name,
          variables: [labelOf(variableA), labelOf(variableB)],
          type,
          rows: [
            { label: 'Coefficient (r)', value: formatNumber(correlation.r) },
            { label: 'Paired observations (n)', value: String(correlation.n) },
            { label: 'Strength', value: correlation.strength },
            { label: 'Direction', value: correlation.direction },
          ],
          interpretation: `The ${type.toLowerCase()} coefficient between ${labelOf(variableA)} and ${labelOf(variableB)} is ${formatNumber(correlation.r, 3)}, a ${correlation.strength.toLowerCase()} ${correlation.direction.toLowerCase()} association. Correlation does not establish causation.`,
          assumptions: [
            'Pearson correlation assumes a linear relationship; Spearman uses ranks and is less sensitive to outliers.',
            'Values are paired by row order; confirm that pairing is meaningful.',
            'Correlation does not establish causation.',
          ],
          chart: null,
        });
        return;
      }

      if (type === 'Linear regression') {
        if (!variableA || !variableB) {
          setError('Choose a predictor variable and an outcome variable.');
          return;
        }
        const x = numericValues(dataset.records, variableA).values;
        const y = numericValues(dataset.records, variableB).values;
        const regression = linearRegression(x, y);
        if (!regression) {
          setError(
            'Regression could not be computed; the predictor needs at least two values with variation.',
          );
          return;
        }
        setResult({
          title: `Linear regression: ${labelOf(variableB)} on ${labelOf(variableA)}`,
          datasetName: dataset.name,
          variables: [labelOf(variableA), labelOf(variableB)],
          type,
          rows: [
            { label: 'Equation', value: `${labelOf(variableB)} = ${regression.equation}` },
            { label: 'Slope', value: formatNumber(regression.slope) },
            { label: 'Intercept', value: formatNumber(regression.intercept) },
            { label: 'R-squared', value: formatNumber(regression.rSquared) },
            { label: 'Observations (n)', value: String(regression.n) },
          ],
          interpretation: `The fitted line accounts for ${(regression.rSquared * 100).toFixed(1)}% of the sample variance in ${labelOf(variableB)}. Each one-unit increase in ${labelOf(variableA)} is associated with a modelled ${formatNumber(regression.slope, 3)}-unit change, before checking residuals or significance.`,
          assumptions: [
            'Linearity, independent residuals, and roughly constant variance are assumed.',
            'This preview does not calculate standard errors, confidence intervals or p-values for coefficients.',
            'Fictional sample data does not support real-world conclusions.',
          ],
          chart: null,
        });
      }
    } catch {
      setError('This analysis could not be completed with the current selection.');
    }
  }

  function saveAnalysis() {
    if (!result || !dataset) return;
    if (activeAnalysisId) {
      setFeedback('This analysis is already saved in this browser.');
      return;
    }
    const record: DataLabAnalysisRecord = {
      id: datalabIdentifier('analysis'),
      title: result.title,
      datasetId: dataset.id,
      type: result.type,
      variables: result.variables,
      summary: result.interpretation,
      createdAt: new Date().toISOString(),
      status: 'Saved',
    };
    workspace.saveAnalysis(record);
    setActiveAnalysisId(record.id);
    setFeedback('Saved this analysis in the browser.');
  }

  function exportResult() {
    if (!result) return;
    const content = [
      result.title,
      `Dataset: ${result.datasetName}`,
      `Analysis: ${result.type}`,
      '',
      ...result.rows.map((row) => `${row.label}: ${row.value}`),
      '',
      `Interpretation: ${result.interpretation}`,
      '',
      'Assumptions:',
      ...result.assumptions.map((assumption) => `- ${assumption}`),
    ].join('\n');
    downloadTextFile('datalab-analysis.txt', content);
    setFeedback('Exported the analysis result as a plain-text summary.');
  }

  function deleteSavedAnalysis(id: string) {
    workspace.deleteAnalysis(id);
    if (activeAnalysisId === id) setActiveAnalysisId(null);
    setFeedback('Removed the saved analysis.');
  }

  const variableNeeds: string[] = (() => {
    if (analysisType === 'Summary statistics' || analysisType === 'Confidence interval')
      return ['numeric'];
    if (analysisType === 'Frequency distribution') return ['any'];
    if (analysisType === 'Independent samples t-test' || analysisType === 'One-way ANOVA')
      return ['numeric', 'group'];
    if (analysisType === 'Chi-square test') return ['text', 'text'];
    if (analysisType === 'Paired samples t-test') return ['numeric', 'numeric'];
    if (analysisType === 'Pearson correlation' || analysisType === 'Spearman correlation')
      return ['numeric', 'numeric'];
    if (analysisType === 'Linear regression') return ['numeric', 'numeric'];
    return ['numeric'];
  })();

  return (
    <DataLabLayout
      eyebrow="DATALAB · STATISTICAL ANALYSIS"
      title="Statistical analysis"
      description="Configure a statistical test, run deterministic calculations on fictional sample data, and review assumptions before saving or exporting results."
      breadcrumb="Analysis"
    >
      <div className="dl-analysis-layout">
        <aside className="dl-analysis-side">
          <Panel>
            <SectionHeader title="Dataset" description="Select the data to analyse." />
            <Select
              aria-label="Analysis dataset"
              value={dataset?.id ?? ''}
              onChange={(event) => changeDataset(event.target.value)}
            >
              {datasets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
            {dataset && (
              <p className="dl-inline-note">
                {dataset.records.length} rows · {dataset.columns.length} columns · {dataset.status}
              </p>
            )}
          </Panel>
          <Panel>
            <SectionHeader title="Analysis categories" description="Choose a method." />
            <div className="dl-category-list" role="tablist" aria-label="Analysis categories">
              {(Object.keys(analysisTypes) as AnalysisCategory[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={category === item}
                  onClick={() => changeCategory(item)}
                >
                  {item}
                  <span>{analysisTypes[item].length}</span>
                </button>
              ))}
            </div>
            <ul className="dl-method-list">
              {analysisTypes[category].map((method) => (
                <li key={method}>
                  <button
                    type="button"
                    aria-pressed={analysisType === method}
                    onClick={() => {
                      setAnalysisType(method);
                      setError('');
                    }}
                  >
                    {method}
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <SectionHeader title="Saved analyses" description="Stored in this browser." />
            {workspace.state.analyses.length ? (
              <ul className="dl-saved-list">
                {workspace.state.analyses.slice(0, 6).map((analysis) => (
                  <li key={analysis.id}>
                    <div>
                      <strong>{analysis.title}</strong>
                      <p>{analysis.type}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete saved analysis ${analysis.title}`}
                      onClick={() => deleteSavedAnalysis(analysis.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dl-inline-note">No saved analyses yet.</p>
            )}
          </Panel>
        </aside>

        <div className="dl-analysis-main">
          <Panel>
            <SectionHeader
              title="Configure analysis"
              description="Only the options relevant to the selected method are shown."
            />
            <div className="dl-form-grid">
              <FormField label="Analysis type" htmlFor="analysis-type">
                <Select
                  id="analysis-type"
                  value={analysisType}
                  onChange={(event) => {
                    setAnalysisType(event.target.value);
                    setError('');
                  }}
                >
                  {analysisTypes[category].map((method) => (
                    <option key={method}>{method}</option>
                  ))}
                </Select>
              </FormField>

              {variableNeeds[0] === 'text' ? (
                <FormField label="First categorical variable" htmlFor="analysis-variable-a">
                  <Select
                    id="analysis-variable-a"
                    value={variableA}
                    onChange={(event) => setVariableA(event.target.value)}
                  >
                    <option value="">Choose a variable</option>
                    {columns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              ) : variableNeeds[0] === 'any' ? (
                <FormField label="Variable" htmlFor="analysis-variable-a">
                  <Select
                    id="analysis-variable-a"
                    value={variableA}
                    onChange={(event) => setVariableA(event.target.value)}
                  >
                    <option value="">Choose a variable</option>
                    {columns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              ) : (
                <FormField
                  label={
                    analysisType === 'Linear regression'
                      ? 'Predictor variable (X)'
                      : 'Numeric variable'
                  }
                  htmlFor="analysis-variable-a"
                >
                  <Select
                    id="analysis-variable-a"
                    value={variableA}
                    onChange={(event) => setVariableA(event.target.value)}
                  >
                    <option value="">Choose a numeric variable</option>
                    {numericColumns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}

              {variableNeeds[1] === 'group' && (
                <FormField label="Grouping variable" htmlFor="analysis-group">
                  <Select
                    id="analysis-group"
                    value={groupVariable}
                    onChange={(event) => setGroupVariable(event.target.value)}
                  >
                    <option value="">Choose a grouping variable</option>
                    {textColumns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}

              {variableNeeds[1] === 'text' && (
                <FormField label="Second categorical variable" htmlFor="analysis-variable-b">
                  <Select
                    id="analysis-variable-b"
                    value={variableB}
                    onChange={(event) => setVariableB(event.target.value)}
                  >
                    <option value="">Choose a variable</option>
                    {columns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}

              {variableNeeds[1] === 'numeric' && (
                <FormField
                  label={
                    analysisType === 'Linear regression'
                      ? 'Outcome variable (Y)'
                      : 'Second numeric variable'
                  }
                  htmlFor="analysis-variable-b"
                >
                  <Select
                    id="analysis-variable-b"
                    value={variableB}
                    onChange={(event) => setVariableB(event.target.value)}
                  >
                    <option value="">Choose a numeric variable</option>
                    {numericColumns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}
            </div>

            {error && (
              <div className="dl-alert dl-alert-warning" role="alert">
                <AlertTriangle size={16} aria-hidden="true" />
                <p>{error}</p>
              </div>
            )}
            {feedback && (
              <div className="dl-alert dl-alert-success" role="status">
                <Check size={16} aria-hidden="true" />
                <p>{feedback}</p>
              </div>
            )}

            <div className="dl-form-actions">
              <Button type="button" onClick={runAnalysis}>
                <Play size={15} aria-hidden="true" />
                Run analysis
              </Button>
            </div>
            <p className="dl-inline-note">
              <Info size={14} aria-hidden="true" /> Calculations run in your browser on the selected
              sample rows. Only the methods shown here are implemented; see the method list for what
              is genuinely supported.
            </p>
          </Panel>

          {result ? (
            <Panel>
              <SectionHeader
                title={result.title}
                description={`${result.type} · ${result.datasetName}`}
              />
              <div className="dl-result-meta">
                {result.variables.map((variable) => (
                  <Chip tone="blue" key={variable}>
                    {variable}
                  </Chip>
                ))}
              </div>
              <div className="dl-table-wrap">
                <table className="dl-table">
                  <thead>
                    <tr>
                      <th scope="col">Measure</th>
                      <th scope="col">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row) => (
                      <tr key={row.label}>
                        <td>{row.label}</td>
                        <td>
                          <strong>{row.value}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {result.chart && (
                <div
                  className="dl-inline-chart"
                  role="img"
                  aria-label={`Chart for ${result.title}`}
                >
                  {result.chart.map((point) => {
                    const max = Math.max(...result.chart!.map((item) => item.value), 1);
                    return (
                      <div className="dl-inline-bar" key={point.label}>
                        <span>{point.label}</span>
                        <div>
                          <i style={{ width: `${(point.value / max) * 100}%` }} />
                        </div>
                        <strong>{formatNumber(point.value, 2)}</strong>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="dl-interpretation">
                <h3>Interpretation</h3>
                <p>{result.interpretation}</p>
              </div>

              <div className="dl-assumptions">
                <h3>
                  <AlertTriangle size={15} aria-hidden="true" /> Assumptions and limitations
                </h3>
                <ul>
                  {result.assumptions.map((assumption) => (
                    <li key={assumption}>{assumption}</li>
                  ))}
                </ul>
              </div>

              <div className="dl-result-actions">
                <Button type="button" onClick={saveAnalysis}>
                  <BookmarkPlus size={15} aria-hidden="true" />
                  Save analysis
                </Button>
                <Button type="button" variant="secondary" onClick={exportResult}>
                  <Download size={15} aria-hidden="true" />
                  Export results
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/dashboard/datalab/visualizations">
                    <BarChart3 size={15} aria-hidden="true" />
                    Create visualization
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/dashboard/datalab/ai-analyst">
                    <MessageSquareText size={15} aria-hidden="true" />
                    Send to AI Analyst
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/dashboard/datalab/reports">
                    <FileBarChart size={15} aria-hidden="true" />
                    Add to report
                  </Link>
                </Button>
              </div>
            </Panel>
          ) : (
            <Panel>
              <Empty
                title="No results yet"
                description="Select a dataset, choose a method and configure the variables to run a real calculation on the fictional sample data."
              >
                <Button type="button" onClick={runAnalysis}>
                  <FlaskConical size={15} aria-hidden="true" />
                  Run sample analysis
                </Button>
              </Empty>
            </Panel>
          )}
        </div>

        <aside className="dl-analysis-side">
          <DataLabAssistantPanel
            contextLabel={result ? result.title : (dataset?.name ?? 'No dataset selected')}
            suggestions={[
              'Explain this result in plain language.',
              'What assumptions should I check?',
              'Which test should I use next?',
              'Help me write an academic interpretation.',
            ]}
          />
          <Panel>
            <SectionHeader title="Method coverage" description="Preview support status." />
            <ul className="dl-method-coverage">
              <li>
                <Check size={14} aria-hidden="true" /> Descriptive statistics
              </li>
              <li>
                <Check size={14} aria-hidden="true" /> Confidence intervals (t-based)
              </li>
              <li>
                <Check size={14} aria-hidden="true" /> Independent and paired t-tests
              </li>
              <li>
                <Check size={14} aria-hidden="true" /> One-way ANOVA and chi-square
              </li>
              <li>
                <Check size={14} aria-hidden="true" /> Pearson, Spearman and linear regression
              </li>
              <li className="dl-method-pending">
                <Info size={14} aria-hidden="true" /> Post-hoc tests and assumption diagnostics:
                pending
              </li>
            </ul>
          </Panel>
        </aside>
      </div>
    </DataLabLayout>
  );
}
