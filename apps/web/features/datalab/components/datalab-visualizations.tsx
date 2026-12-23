'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Copy,
  Download,
  Info,
  LineChart,
  Pencil,
  PieChart,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { Button, Input, Select } from '@edupilot/ui';
import { Chip, Empty, FormField, Panel, SectionHeader } from '@/components/dashboard/primitives';
import { DataLabLayout } from '@/features/datalab/components/datalab-shell';
import { DataLabChart } from '@/features/datalab/components/datalab-chart';
import { datalabIdentifier, useDataLab } from '@/features/datalab/datalab-context';
import type { DataLabChartType, DataLabVisualization } from '@/types/datalab';

const chartOptions: { type: DataLabChartType; label: string; group: 'Basic' | 'Statistical' }[] = [
  { type: 'bar', label: 'Bar chart', group: 'Basic' },
  { type: 'line', label: 'Line chart', group: 'Basic' },
  { type: 'pie', label: 'Pie chart', group: 'Basic' },
  { type: 'area', label: 'Area chart', group: 'Basic' },
  { type: 'scatter', label: 'Scatter plot', group: 'Basic' },
  { type: 'histogram', label: 'Histogram', group: 'Statistical' },
  { type: 'box', label: 'Box plot', group: 'Statistical' },
  { type: 'heatmap', label: 'Heatmap', group: 'Statistical' },
  { type: 'correlation', label: 'Correlation matrix', group: 'Statistical' },
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  );
}

export function DataLabVisualizations() {
  const workspace = useDataLab();
  const datasets = workspace.state.datasets;
  const saved = workspace.state.visualizations;
  const [datasetId, setDatasetId] = useState(
    workspace.state.activeDatasetId || datasets[0]?.id || '',
  );
  const dataset = datasets.find((item) => item.id === datasetId) ?? datasets[0];
  const [chartType, setChartType] = useState<DataLabChartType>('bar');
  const [xKey, setXKey] = useState('');
  const [yKey, setYKey] = useState('');
  const [aggregation, setAggregation] = useState<DataLabVisualization['aggregation']>('Mean');
  const [title, setTitle] = useState('Untitled visualization');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const columns = dataset?.columns ?? [];
  const numericColumns = columns.filter(
    (column) => column.type === 'number' || column.type === 'integer',
  );
  const effectiveX = xKey || columns[0]?.name || '';
  const effectiveY = yKey || numericColumns[0]?.name || columns[0]?.name || '';

  const groups = useMemo(
    () => ({
      Basic: chartOptions.filter((option) => option.group === 'Basic'),
      Statistical: chartOptions.filter((option) => option.group === 'Statistical'),
    }),
    [],
  );

  function chooseDataset(nextId: string) {
    setDatasetId(nextId);
    setXKey('');
    setYKey('');
    setFeedback('');
    setError('');
  }

  function chooseChart(nextType: DataLabChartType) {
    setChartType(nextType);
    if (
      nextType === 'correlation' ||
      nextType === 'heatmap' ||
      nextType === 'histogram' ||
      nextType === 'box'
    ) {
      setAggregation('Count');
    }
    setError('');
  }

  function saveChart() {
    if (!dataset) return;
    if (!title.trim()) {
      setError('Enter a title for this visualization.');
      return;
    }
    if (!effectiveX || !effectiveY) {
      setError('Choose the X and Y variables before saving.');
      return;
    }
    const record: DataLabVisualization = {
      id: editingId ?? datalabIdentifier('viz'),
      title: title.trim(),
      datasetId: dataset.id,
      chartType,
      xKey: effectiveX,
      yKey: effectiveY,
      aggregation,
      updatedAt: new Date().toISOString(),
    };
    if (editingId) workspace.updateVisualization(record);
    else workspace.addVisualization(record);
    setEditingId(null);
    setFeedback(`Saved "${record.title}" in the browser.`);
    setError('');
  }

  function editVisualization(visualization: DataLabVisualization) {
    setEditingId(visualization.id);
    setDatasetId(visualization.datasetId);
    setChartType(visualization.chartType);
    setXKey(visualization.xKey);
    setYKey(visualization.yKey);
    setAggregation(visualization.aggregation);
    setTitle(visualization.title);
    setFeedback('');
    setError('');
  }

  function duplicateVisualization(visualization: DataLabVisualization) {
    workspace.addVisualization({
      ...visualization,
      id: datalabIdentifier('viz'),
      title: `${visualization.title} (copy)`,
      updatedAt: new Date().toISOString(),
    });
    setFeedback(`Duplicated "${visualization.title}".`);
  }

  function exportConfig(visualization?: DataLabVisualization) {
    const config = visualization ?? {
      title,
      datasetId: dataset?.id ?? '',
      chartType,
      xKey: effectiveX,
      yKey: effectiveY,
      aggregation,
    };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'datalab-chart-config.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setFeedback('Exported the chart configuration as JSON. Image export is not connected yet.');
  }

  return (
    <DataLabLayout
      eyebrow="DATALAB · VISUALIZATION STUDIO"
      title="Visualization studio"
      description="Build responsive Recharts previews from fictional sample data, save chart configurations and compare patterns across variables."
      breadcrumb="Visualizations"
    >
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

      <div className="dl-viz-layout">
        <aside className="dl-viz-side">
          <Panel>
            <SectionHeader title="Dataset" description="Choose the sample dataset." />
            <Select
              aria-label="Visualization dataset"
              value={dataset?.id ?? ''}
              onChange={(event) => chooseDataset(event.target.value)}
            >
              {datasets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Panel>
          <Panel>
            <SectionHeader title="Chart library" description="Select a chart type." />
            {(['Basic', 'Statistical'] as const).map((group) => (
              <div className="dl-chart-library" key={group}>
                <span>{group} charts</span>
                <div>
                  {groups[group].map((option) => (
                    <button
                      key={option.type}
                      type="button"
                      aria-pressed={chartType === option.type}
                      onClick={() => chooseChart(option.type)}
                    >
                      {option.type === 'bar' ? (
                        <BarChart3 size={15} aria-hidden="true" />
                      ) : option.type === 'line' || option.type === 'area' ? (
                        <LineChart size={15} aria-hidden="true" />
                      ) : option.type === 'pie' ? (
                        <PieChart size={15} aria-hidden="true" />
                      ) : (
                        <Plus size={15} aria-hidden="true" />
                      )}
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </Panel>
        </aside>

        <div className="dl-viz-main">
          <Panel>
            <SectionHeader
              title={title || 'Untitled visualization'}
              description={
                dataset
                  ? `${chartOptions.find((option) => option.type === chartType)?.label} · ${dataset.name}`
                  : 'Choose a dataset to preview a chart.'
              }
            />
            {dataset ? (
              <DataLabChart
                dataset={dataset}
                chartType={chartType}
                xKey={effectiveX}
                yKey={effectiveY}
                aggregation={aggregation}
                title={title || 'Untitled visualization'}
              />
            ) : (
              <Empty
                title="No dataset selected"
                description="Import or select a dataset to start building a visualization."
              />
            )}
            <p className="dl-inline-note">
              Chart previews use real Recharts rendering and deterministic calculations on the
              fictional sample data. PNG/SVG image export is not implemented in this preview.
            </p>
            <div className="dl-result-actions">
              <Button type="button" onClick={saveChart}>
                <Save size={15} aria-hidden="true" />
                {editingId ? 'Update chart' : 'Save chart'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => exportConfig()}>
                <Download size={15} aria-hidden="true" />
                Export config (JSON)
              </Button>
              <Button asChild variant="secondary">
                <Link href="/dashboard/datalab/reports">Add to report</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/dashboard/researchmate">Insert into ResearchMate</Link>
              </Button>
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title="Saved visualizations"
              description="Gallery of chart configurations stored in this browser."
            />
            {saved.length ? (
              <div className="dl-saved-viz-grid">
                {saved.map((visualization) => {
                  const savedDataset = datasets.find((item) => item.id === visualization.datasetId);
                  return (
                    <article className="dl-saved-viz-card" key={visualization.id}>
                      <div className="dl-saved-viz-head">
                        <Chip tone="violet">{visualization.chartType}</Chip>
                        <span>{formatDate(visualization.updatedAt)}</span>
                      </div>
                      <h3>{visualization.title}</h3>
                      <p>
                        {savedDataset?.name ?? 'Dataset removed'} · {visualization.xKey} vs{' '}
                        {visualization.yKey}
                      </p>
                      <div className="dl-saved-viz-actions">
                        <Button
                          type="button"
                          variant="secondary"
                          size="small"
                          onClick={() => editVisualization(visualization)}
                        >
                          <Pencil size={13} aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="small"
                          onClick={() => duplicateVisualization(visualization)}
                        >
                          <Copy size={13} aria-hidden="true" />
                          Duplicate
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="small"
                          onClick={() => exportConfig(visualization)}
                        >
                          <Download size={13} aria-hidden="true" />
                          Export
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete visualization ${visualization.title}`}
                          onClick={() => {
                            workspace.deleteVisualization(visualization.id);
                            setFeedback(`Deleted "${visualization.title}".`);
                          }}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <Empty
                title="No saved visualizations"
                description="Configure a chart and save it to see it in this gallery."
              />
            )}
          </Panel>
        </div>

        <aside className="dl-viz-side">
          <Panel>
            <SectionHeader title="Chart settings" description="Configure variables and labels." />
            <div className="dl-form-stack">
              <FormField label="Chart title" htmlFor="viz-title">
                <Input
                  id="viz-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </FormField>
              <FormField label="Chart type" htmlFor="viz-type">
                <Select
                  id="viz-type"
                  value={chartType}
                  onChange={(event) => chooseChart(event.target.value as DataLabChartType)}
                >
                  {chartOptions.map((option) => (
                    <option key={option.type} value={option.type}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="X-axis variable" htmlFor="viz-x">
                <Select
                  id="viz-x"
                  value={effectiveX}
                  onChange={(event) => setXKey(event.target.value)}
                >
                  <option value="">Choose a variable</option>
                  {columns.map((column) => (
                    <option key={column.name} value={column.name}>
                      {column.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Y-axis variable" htmlFor="viz-y">
                <Select
                  id="viz-y"
                  value={effectiveY}
                  onChange={(event) => setYKey(event.target.value)}
                >
                  <option value="">Choose a variable</option>
                  {columns.map((column) => (
                    <option key={column.name} value={column.name}>
                      {column.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Aggregation" htmlFor="viz-aggregation">
                <Select
                  id="viz-aggregation"
                  value={aggregation}
                  onChange={(event) =>
                    setAggregation(event.target.value as DataLabVisualization['aggregation'])
                  }
                >
                  <option>None</option>
                  <option>Mean</option>
                  <option>Sum</option>
                  <option>Count</option>
                </Select>
              </FormField>
            </div>
            <p className="dl-inline-note">
              Each X-axis category is aggregated using the option above. Scatter plots use raw
              numeric pairs; box plots show a summary of the Y variable.
            </p>
          </Panel>
        </aside>
      </div>
    </DataLabLayout>
  );
}
