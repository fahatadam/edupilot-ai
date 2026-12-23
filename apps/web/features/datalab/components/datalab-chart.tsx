'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  correlationMatrix,
  histogram,
  numericValues,
  summarize,
} from '@/features/datalab/statistics';
import type { DataLabChartType, DataLabDataset, DataLabVisualization } from '@/types/datalab';

const palette = ['#2864dc', '#37b8d8', '#7c5cdb', '#d9912b', '#1f9d6b', '#c24c6a'];

interface ChartProps {
  dataset: DataLabDataset;
  chartType: DataLabChartType;
  xKey: string;
  yKey: string;
  aggregation: DataLabVisualization['aggregation'];
  title: string;
}

function aggregate(
  dataset: DataLabDataset,
  xKey: string,
  yKey: string,
  aggregation: DataLabVisualization['aggregation'],
) {
  const groups = new Map<string, number[]>();
  for (const record of dataset.records) {
    const group = String(record[xKey] ?? '');
    const raw = record[yKey];
    if (aggregation === 'Count') {
      groups.set(group, [...(groups.get(group) ?? []), 1]);
      continue;
    }
    const value = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isFinite(value)) continue;
    groups.set(group, [...(groups.get(group) ?? []), value]);
  }
  return [...groups.entries()].map(([label, values]) => {
    const sum = values.reduce((total, value) => total + value, 0);
    const value =
      aggregation === 'Mean'
        ? sum / values.length
        : aggregation === 'Count'
          ? values.length
          : aggregation === 'Sum'
            ? sum
            : (values[0] ?? 0);
    return { label, value };
  });
}

export function DataLabChart({ dataset, chartType, xKey, yKey, aggregation, title }: ChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const data = useMemo(
    () => aggregate(dataset, xKey, yKey, aggregation),
    [dataset, xKey, yKey, aggregation],
  );

  const summaryText = useMemo(() => {
    if (chartType === 'correlation' || chartType === 'heatmap') return 'Correlation matrix';
    if (chartType === 'box') {
      const summary = summarize(numericValues(dataset.records, yKey).values);
      return `Median ${summary.median ?? '—'}, Q1 ${summary.q1 ?? '—'}, Q3 ${summary.q3 ?? '—'}`;
    }
    return data.map((point) => `${point.label}: ${Number(point.value.toFixed(2))}`).join('; ');
  }, [chartType, data, dataset, yKey]);

  if (chartType === 'correlation' || chartType === 'heatmap') {
    const numericColumns = dataset.columns.filter(
      (column) => column.type === 'number' || column.type === 'integer',
    );
    if (numericColumns.length < 2) {
      return <p className="dl-inline-note">Select a dataset with at least two numeric columns.</p>;
    }
    const matrix = correlationMatrix(
      numericColumns.map((column) => ({ key: column.name, label: column.name })),
      dataset.records,
    );
    return (
      <div className="dl-table-wrap">
        <table className="dl-table dl-correlation-table">
          <thead>
            <tr>
              <th scope="col">Variable</th>
              {numericColumns.map((column) => (
                <th scope="col" key={column.name}>
                  {column.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {row.values.map((value, index) => (
                  <td
                    key={index}
                    style={{
                      background:
                        value === null
                          ? undefined
                          : `rgba(40, 100, 220, ${Math.min(0.45, Math.abs(value) * 0.45)})`,
                    }}
                  >
                    {value === null ? '—' : value.toFixed(2)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (chartType === 'box') {
    const summary = summarize(numericValues(dataset.records, yKey).values);
    if (summary.count === 0 || summary.min === null || summary.max === null) {
      return <p className="dl-inline-note">Choose a numeric Y-axis variable for a box plot.</p>;
    }
    const width = 520;
    const height = 170;
    const scale = (value: number) =>
      40 + ((value - summary.min!) / Math.max(1, summary.max! - summary.min!)) * (width - 80);
    return (
      <figure className="dl-boxplot" aria-label={title}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Box plot summary: ${summaryText}`}
        >
          <line x1={32} y1={90} x2={width - 24} y2={90} stroke="#c7d3e5" strokeWidth={1} />
          <rect
            x={scale(summary.q1 ?? summary.min)}
            y={68}
            width={Math.max(4, scale(summary.q3 ?? summary.max) - scale(summary.q1 ?? summary.min))}
            height={44}
            rx={5}
            fill="#dbe8ff"
            stroke="#2864dc"
          />
          <line
            x1={scale(summary.min)}
            y1={90}
            x2={scale(summary.q1 ?? summary.min)}
            y2={90}
            stroke="#2864dc"
            strokeWidth={2}
          />
          <line
            x1={scale(summary.q3 ?? summary.max)}
            y1={90}
            x2={scale(summary.max)}
            y2={90}
            stroke="#2864dc"
            strokeWidth={2}
          />
          <line
            x1={scale(summary.min)}
            y1={74}
            x2={scale(summary.min)}
            y2={106}
            stroke="#2864dc"
            strokeWidth={2}
          />
          <line
            x1={scale(summary.max)}
            y1={74}
            x2={scale(summary.max)}
            y2={106}
            stroke="#2864dc"
            strokeWidth={2}
          />
          <line
            x1={scale(summary.median ?? summary.min)}
            y1={68}
            x2={scale(summary.median ?? summary.min)}
            y2={112}
            stroke="#142b4a"
            strokeWidth={3}
          />
          <text x={scale(summary.min)} y={130} fontSize={10} textAnchor="middle" fill="#62738a">
            {summary.min.toFixed(1)}
          </text>
          <text x={scale(summary.max)} y={130} fontSize={10} textAnchor="middle" fill="#62738a">
            {summary.max.toFixed(1)}
          </text>
          <text
            x={scale(summary.median ?? summary.min)}
            y={54}
            fontSize={10}
            textAnchor="middle"
            fill="#142b4a"
          >
            Median {summary.median?.toFixed(1)}
          </text>
        </svg>
        <figcaption className="sr-only">{summaryText}</figcaption>
      </figure>
    );
  }

  if (chartType === 'histogram') {
    const bins = histogram(numericValues(dataset.records, yKey || xKey).values, 8);
    if (!bins.length) {
      return <p className="dl-inline-note">Choose a numeric variable for a histogram.</p>;
    }
    return (
      <figure className="dl-chart-figure" aria-label={title}>
        {mounted ? (
          <ResponsiveContainer width="100%" height={280} minWidth={0}>
            <BarChart data={bins} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="#e8eef6" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: '#62738a' }}
                interval={0}
                angle={-18}
                dy={10}
                height={52}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#62738a' }} />
              <Tooltip />
              <Bar dataKey="count" name="Records" fill="#2864dc" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="dl-chart-placeholder" />
        )}
        <figcaption className="sr-only">{summaryText}</figcaption>
      </figure>
    );
  }

  if (!data.length) {
    return (
      <p className="dl-inline-note">
        No plottable values were found for {xKey} and {yKey}. Choose compatible variables or an
        aggregation.
      </p>
    );
  }

  return (
    <figure className="dl-chart-figure" aria-label={title}>
      {mounted ? (
        <ResponsiveContainer width="100%" height={300} minWidth={0}>
          {chartType === 'bar' ? (
            <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="#e8eef6" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#62738a' }} />
              <YAxis tick={{ fontSize: 11, fill: '#62738a' }} />
              <Tooltip />
              <Bar dataKey="value" name={yKey} fill="#2864dc" radius={[4, 4, 0, 0]}>
                {data.map((_, index) => (
                  <Cell key={index} fill={palette[index % palette.length]} />
                ))}
              </Bar>
            </BarChart>
          ) : chartType === 'line' ? (
            <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
              <CartesianGrid vertical={false} stroke="#e8eef6" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#62738a' }} />
              <YAxis tick={{ fontSize: 11, fill: '#62738a' }} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="value"
                name={yKey}
                stroke="#2864dc"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </LineChart>
          ) : chartType === 'area' ? (
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
              <defs>
                <linearGradient id="dlAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2864dc" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#2864dc" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#e8eef6" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#62738a' }} />
              <YAxis tick={{ fontSize: 11, fill: '#62738a' }} />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="value"
                name={yKey}
                stroke="#2864dc"
                strokeWidth={2}
                fill="url(#dlAreaFill)"
              />
            </AreaChart>
          ) : chartType === 'pie' ? (
            <PieChart>
              <Tooltip />
              <Legend />
              <Pie
                data={data}
                dataKey="value"
                nameKey="label"
                innerRadius={58}
                outerRadius={98}
                paddingAngle={2}
              >
                {data.map((_, index) => (
                  <Cell key={index} fill={palette[index % palette.length]} />
                ))}
              </Pie>
            </PieChart>
          ) : chartType === 'scatter' ? (
            <ScatterChart margin={{ top: 8, right: 12, left: -10, bottom: 8 }}>
              <CartesianGrid stroke="#e8eef6" />
              <XAxis
                type="number"
                dataKey="x"
                name={xKey}
                tick={{ fontSize: 11, fill: '#62738a' }}
              />
              <YAxis
                type="number"
                dataKey="y"
                name={yKey}
                tick={{ fontSize: 11, fill: '#62738a' }}
              />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} />
              <Scatter name={`${xKey} vs ${yKey}`} fill="#2864dc">
                {dataset.records
                  .map((record) => ({
                    x: Number(record[xKey]),
                    y: Number(record[yKey]),
                  }))
                  .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))
                  .map((_, index) => (
                    <Cell key={index} fill={palette[index % palette.length]} />
                  ))}
              </Scatter>
            </ScatterChart>
          ) : (
            <BarChart data={data}>
              <Bar dataKey="value" fill="#2864dc" />
            </BarChart>
          )}
        </ResponsiveContainer>
      ) : (
        <div className="dl-chart-placeholder" aria-hidden="true" />
      )}
      <figcaption className="sr-only">{summaryText}</figcaption>
    </figure>
  );
}
