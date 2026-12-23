'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Columns3,
  Download,
  Filter,
  Pencil,
  Play,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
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
import { Chip, Empty, FormField, Panel, SectionHeader } from '@/components/dashboard/primitives';
import { DataLabLayout } from '@/features/datalab/components/datalab-shell';
import { datalabIdentifier, useDataLab } from '@/features/datalab/datalab-context';
import { downloadTextFile } from '@/features/datalab/csv';
import {
  correlationMatrix,
  frequencyDistribution,
  numericValues,
  summarize,
} from '@/features/datalab/statistics';
import type { DataLabDataset } from '@/types/datalab';

type ExplorerTab = 'preview' | 'columns' | 'quality' | 'statistics' | 'transformations';

const tabs: { id: ExplorerTab; label: string }[] = [
  { id: 'preview', label: 'Data Preview' },
  { id: 'columns', label: 'Column Overview' },
  { id: 'quality', label: 'Data Quality' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'transformations', label: 'Transformations' },
];

interface TransformationRecord {
  id: string;
  label: string;
  detail: string;
  snapshot: Pick<DataLabDataset, 'columns' | 'records' | 'rows'>;
}

const pageSize = 8;

function formatNumber(value: number | null, digits = 2) {
  if (value === null || !Number.isFinite(value)) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(digits);
}

export function DataLabExplorer({ datasetId }: { datasetId: string }) {
  const router = useRouter();
  const workspace = useDataLab();
  const dataset = workspace.state.datasets.find((item) => item.id === datasetId);
  const [tab, setTab] = useState<ExplorerTab>('preview');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const [filterColumn, setFilterColumn] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [page, setPage] = useState(1);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(dataset?.name ?? '');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [transformKind, setTransformKind] = useState('Remove duplicates');
  const [transformColumn, setTransformColumn] = useState('');
  const [transformNewName, setTransformNewName] = useState('');
  const [transformError, setTransformError] = useState('');
  const [history, setHistory] = useState<TransformationRecord[]>([]);
  const [feedback, setFeedback] = useState('');

  const columns = dataset?.columns ?? [];
  const visibleColumns = columns.filter((column) => !hiddenColumns.includes(column.name));

  const filteredRecords = useMemo(() => {
    if (!dataset) return [];
    const needle = search.trim().toLowerCase();
    let rows = dataset.records.map((record, index) => ({ record, index }));
    if (needle) {
      rows = rows.filter(({ record }) =>
        Object.values(record).some((value) =>
          String(value ?? '')
            .toLowerCase()
            .includes(needle),
        ),
      );
    }
    if (filterColumn && filterValue) {
      rows = rows.filter(({ record }) =>
        String(record[filterColumn] ?? '')
          .toLowerCase()
          .includes(filterValue.toLowerCase()),
      );
    }
    if (sort) {
      rows = [...rows].sort((left, right) => {
        const a = left.record[sort.key];
        const b = right.record[sort.key];
        if (typeof a === 'number' && typeof b === 'number') {
          return sort.direction === 'asc' ? a - b : b - a;
        }
        const compare = String(a ?? '').localeCompare(String(b ?? ''), undefined, {
          numeric: true,
        });
        return sort.direction === 'asc' ? compare : -compare;
      });
    }
    return rows;
  }, [dataset, search, filterColumn, filterValue, sort]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = filteredRecords.slice((safePage - 1) * pageSize, safePage * pageSize);

  const columnProfiles = useMemo(() => {
    if (!dataset) return [];
    return dataset.columns.map((column) => {
      const raw = dataset.records.map((record) => record[column.name]);
      const missing = raw.filter(
        (value) => value === null || value === undefined || value === '',
      ).length;
      const nonNull = raw.filter((value) => value !== null && value !== undefined && value !== '');
      const unique = new Set(nonNull.map((value) => String(value))).size;
      const numeric = numericValues(dataset.records, column.name);
      const summary = numeric.values.length ? summarize(numeric.values, numeric.missing) : null;
      return { column, missing, nonNull: nonNull.length, unique, summary };
    });
  }, [dataset]);

  const quality = useMemo(() => {
    if (!dataset) return { missingCells: 0, duplicateRows: 0, outliers: [] as string[] };
    const missingCells = columnProfiles.reduce((sum, profile) => sum + profile.missing, 0);
    const seen = new Set<string>();
    let duplicateRows = 0;
    for (const record of dataset.records) {
      const key = JSON.stringify(record);
      if (seen.has(key)) duplicateRows += 1;
      else seen.add(key);
    }
    const outliers = columnProfiles
      .filter((profile) => profile.summary && profile.summary.outliers.length > 0)
      .map(
        (profile) =>
          `${profile.column.name}: ${profile.summary!.outliers.length} potential outlier(s) beyond 1.5 × IQR`,
      );
    return { missingCells, duplicateRows, outliers };
  }, [dataset, columnProfiles]);

  if (!dataset) {
    return (
      <DataLabLayout
        eyebrow="DATALAB · DATASET EXPLORER"
        title="Dataset not found"
        description="This dataset is not available in this browser. It may have been deleted or created in a different browser session."
        breadcrumb="Dataset not found"
      >
        <Panel>
          <Empty
            title="Dataset unavailable"
            description="Return to the DataLab dashboard or import a local CSV file to continue."
          >
            <Button asChild>
              <Link href="/dashboard/datalab">Back to DataLab</Link>
            </Button>
          </Empty>
        </Panel>
      </DataLabLayout>
    );
  }

  const numericColumns = columns.filter(
    (column) => column.type === 'number' || column.type === 'integer',
  );

  function toggleSort(key: string) {
    setSort((current) => {
      if (!current || current.key !== key) return { key, direction: 'asc' };
      if (current.direction === 'asc') return { key, direction: 'desc' };
      return null;
    });
  }

  function downloadDataset() {
    if (!dataset) return;
    const header = dataset.columns.map((column) => column.name).join(',');
    const body = dataset.records
      .map((record) =>
        dataset.columns
          .map((column) => {
            const value = record[column.name];
            const text = value === null || value === undefined ? '' : String(value);
            return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
          })
          .join(','),
      )
      .join('\n');
    downloadTextFile(`${dataset.id}.csv`, `${header}\n${body}`, 'text/csv');
    setFeedback('Downloaded the current sample dataset as CSV.');
  }

  function pushHistory(label: string, detail: string) {
    if (!dataset) return;
    setHistory((items) => [
      {
        id: datalabIdentifier('transform'),
        label,
        detail,
        snapshot: {
          columns: structuredClone(dataset.columns),
          records: structuredClone(dataset.records),
          rows: dataset.rows,
        },
      },
      ...items,
    ]);
  }

  function applyTransformation() {
    if (!dataset) return;
    setTransformError('');
    if (transformKind === 'Remove duplicates') {
      const seen = new Set<string>();
      const records = dataset.records.filter((record) => {
        const key = JSON.stringify(record);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (records.length === dataset.records.length) {
        setTransformError('No duplicate records were found in this dataset.');
        return;
      }
      pushHistory('Removed duplicate rows', `${dataset.records.length - records.length} removed`);
      workspace.updateDataset({ ...dataset, records, rows: records.length });
      setFeedback(`Removed ${dataset.records.length - records.length} duplicate row(s) locally.`);
      return;
    }
    if (!transformColumn) {
      setTransformError('Choose a column for this transformation.');
      return;
    }
    if (transformKind === 'Rename column') {
      const next = transformNewName.trim();
      if (!next) {
        setTransformError('Enter a new column name.');
        return;
      }
      if (dataset.columns.some((column) => column.name === next)) {
        setTransformError('A column with that name already exists.');
        return;
      }
      pushHistory('Renamed a column', `${transformColumn} → ${next}`);
      workspace.updateDataset({
        ...dataset,
        columns: dataset.columns.map((column) =>
          column.name === transformColumn ? { ...column, name: next } : column,
        ),
        records: dataset.records.map((record) => {
          const copy = { ...record };
          copy[next] = copy[transformColumn] ?? null;
          delete copy[transformColumn];
          return copy;
        }),
      });
      setFeedback(`Renamed "${transformColumn}" to "${next}" locally.`);
      return;
    }
    if (transformKind === 'Remove column') {
      if (dataset.columns.length <= 1) {
        setTransformError('A dataset needs at least one column.');
        return;
      }
      pushHistory('Removed a column', transformColumn);
      workspace.updateDataset({
        ...dataset,
        columns: dataset.columns.filter((column) => column.name !== transformColumn),
        records: dataset.records.map((record) => {
          const copy = { ...record };
          delete copy[transformColumn];
          return copy;
        }),
      });
      setFeedback(`Removed column "${transformColumn}" locally.`);
      return;
    }
    if (transformKind === 'Handle missing values') {
      const changed = dataset.records.filter(
        (record) =>
          record[transformColumn] === null ||
          record[transformColumn] === undefined ||
          record[transformColumn] === '',
      ).length;
      if (!changed) {
        setTransformError('No missing values were found in that column.');
        return;
      }
      const column = dataset.columns.find((item) => item.name === transformColumn);
      const fallback =
        column && (column.type === 'number' || column.type === 'integer') ? 0 : 'Missing (filled)';
      pushHistory('Filled missing values', `${transformColumn} · ${changed} cell(s)`);
      workspace.updateDataset({
        ...dataset,
        records: dataset.records.map((record) =>
          record[transformColumn] === null ||
          record[transformColumn] === undefined ||
          record[transformColumn] === ''
            ? { ...record, [transformColumn]: fallback }
            : record,
        ),
      });
      setFeedback(`Filled ${changed} missing value(s) in "${transformColumn}" locally.`);
      return;
    }
  }

  function undoTransformation(id: string) {
    if (!dataset) return;
    const record = history.find((item) => item.id === id);
    if (!record) return;
    workspace.updateDataset({ ...dataset, ...record.snapshot });
    setHistory((items) => items.filter((item) => item.id !== id));
    setFeedback(`Undid "${record.label}".`);
  }

  return (
    <DataLabLayout
      eyebrow="DATALAB · DATASET EXPLORER"
      title={dataset.name}
      description={dataset.description}
      breadcrumb={dataset.name}
      actions={
        <>
          <Button type="button" variant="secondary" onClick={() => setRenameOpen(true)}>
            <Pencil size={15} aria-hidden="true" />
            Edit name
          </Button>
          <Button type="button" variant="secondary" onClick={downloadDataset}>
            <Download size={15} aria-hidden="true" />
            Download CSV
          </Button>
          <Button type="button" variant="secondary" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} aria-hidden="true" />
            Delete
          </Button>
        </>
      }
    >
      <div className="dl-dataset-meta">
        <div>
          <span>File type</span>
          <strong>{dataset.fileType}</strong>
        </div>
        <div>
          <span>Rows</span>
          <strong>{dataset.records.length}</strong>
        </div>
        <div>
          <span>Columns</span>
          <strong>{dataset.columns.length}</strong>
        </div>
        <div>
          <span>Category</span>
          <strong>{dataset.category}</strong>
        </div>
        <div>
          <span>Status</span>
          <Chip tone={dataset.status === 'Demo dataset' ? 'blue' : 'green'}>{dataset.status}</Chip>
        </div>
        <div>
          <span>Source note</span>
          <p>{dataset.sourceNote}</p>
        </div>
      </div>

      {feedback && (
        <div className="dl-alert dl-alert-success" role="status">
          <Check size={16} aria-hidden="true" />
          <p>{feedback}</p>
        </div>
      )}

      <div className="dl-explorer-tabs" role="tablist" aria-label="Dataset views">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'preview' && (
        <Panel>
          <div className="dl-explorer-toolbar">
            <div className="dl-search">
              <Search size={16} aria-hidden="true" />
              <Input
                aria-label="Search dataset records"
                placeholder="Search records…"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Select
              aria-label="Filter column"
              value={filterColumn}
              onChange={(event) => {
                setFilterColumn(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All columns</option>
              {columns.map((column) => (
                <option key={column.name} value={column.name}>
                  {column.name}
                </option>
              ))}
            </Select>
            <Input
              aria-label="Filter value"
              placeholder="Filter value"
              value={filterValue}
              onChange={(event) => {
                setFilterValue(event.target.value);
                setPage(1);
              }}
              disabled={!filterColumn}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => setColumnMenuOpen((open) => !open)}
            >
              <Columns3 size={15} aria-hidden="true" />
              Columns
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setSearch('');
                setFilterColumn('');
                setFilterValue('');
                setSort(null);
                setPage(1);
              }}
            >
              <Filter size={15} aria-hidden="true" />
              Reset
            </Button>
          </div>

          {columnMenuOpen && (
            <div className="dl-column-menu" aria-label="Column visibility">
              {columns.map((column) => (
                <label key={column.name}>
                  <input
                    type="checkbox"
                    checked={!hiddenColumns.includes(column.name)}
                    onChange={() =>
                      setHiddenColumns((current) =>
                        current.includes(column.name)
                          ? current.filter((name) => name !== column.name)
                          : [...current, column.name],
                      )
                    }
                  />
                  {column.name}
                </label>
              ))}
            </div>
          )}

          {selectedRows.length > 0 && (
            <p className="dl-inline-note">
              {selectedRows.length} row(s) selected. Row selection is a preview interaction and does
              not change the data.
            </p>
          )}

          <div className="dl-table-wrap">
            <table className="dl-table dl-data-grid">
              <thead>
                <tr>
                  <th scope="col" className="dl-row-select">
                    <span className="sr-only">Select row</span>
                  </th>
                  <th scope="col">#</th>
                  {visibleColumns.map((column) => (
                    <th scope="col" key={column.name}>
                      <button
                        type="button"
                        className="dl-sort-button"
                        onClick={() => toggleSort(column.name)}
                      >
                        {column.name}
                        {sort?.key === column.name &&
                          (sort.direction === 'asc' ? (
                            <ArrowUp size={12} aria-hidden="true" />
                          ) : (
                            <ArrowDown size={12} aria-hidden="true" />
                          ))}
                      </button>
                      <small>{column.type}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pagedRecords.map(({ record, index }) => (
                  <tr key={index} className={selectedRows.includes(index) ? 'dl-row-selected' : ''}>
                    <td className="dl-row-select">
                      <input
                        type="checkbox"
                        aria-label={`Select row ${index + 1}`}
                        checked={selectedRows.includes(index)}
                        onChange={() =>
                          setSelectedRows((current) =>
                            current.includes(index)
                              ? current.filter((item) => item !== index)
                              : [...current, index],
                          )
                        }
                      />
                    </td>
                    <td>{index + 1}</td>
                    {visibleColumns.map((column) => (
                      <td key={column.name}>
                        {record[column.name] === null ||
                        record[column.name] === undefined ||
                        record[column.name] === '' ? (
                          <span className="dl-missing">Missing</span>
                        ) : (
                          String(record[column.name])
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                {!pagedRecords.length && (
                  <tr>
                    <td colSpan={visibleColumns.length + 2}>
                      <div className="dl-table-empty">
                        <Filter size={18} aria-hidden="true" />
                        <p>No records match the current search and filter.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="dl-pagination">
            <span>
              Showing {filteredRecords.length ? (safePage - 1) * pageSize + 1 : 0}–
              {Math.min(safePage * pageSize, filteredRecords.length)} of {filteredRecords.length}{' '}
              records
            </span>
            <div>
              <Button
                type="button"
                variant="secondary"
                size="small"
                disabled={safePage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </Button>
              <span>
                Page {safePage} of {totalPages}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="small"
                disabled={safePage >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {tab === 'columns' && (
        <div className="dl-profile-grid">
          {columnProfiles.map((profile) => (
            <Panel key={profile.column.name}>
              <div className="dl-profile-head">
                <div>
                  <h3>{profile.column.name}</h3>
                  <Chip tone="blue">{profile.column.type}</Chip>
                </div>
                <span>{profile.unique} unique</span>
              </div>
              <dl className="dl-profile-stats">
                <div>
                  <dt>Non-null</dt>
                  <dd>{profile.nonNull}</dd>
                </div>
                <div>
                  <dt>Missing</dt>
                  <dd>{profile.missing}</dd>
                </div>
                {profile.summary && (
                  <>
                    <div>
                      <dt>Minimum</dt>
                      <dd>{formatNumber(profile.summary.min)}</dd>
                    </div>
                    <div>
                      <dt>Maximum</dt>
                      <dd>{formatNumber(profile.summary.max)}</dd>
                    </div>
                    <div>
                      <dt>Mean</dt>
                      <dd>{formatNumber(profile.summary.mean)}</dd>
                    </div>
                    <div>
                      <dt>Median</dt>
                      <dd>{formatNumber(profile.summary.median)}</dd>
                    </div>
                  </>
                )}
              </dl>
              {!profile.summary && (
                <p className="dl-inline-note">
                  Summary statistics are shown only for numeric and integer columns.
                </p>
              )}
            </Panel>
          ))}
        </div>
      )}

      {tab === 'quality' && (
        <div className="dl-quality-grid">
          <Panel>
            <SectionHeader
              title="Data quality summary"
              description="Calculated from the records currently in this browser."
            />
            <div className="dl-quality-metrics">
              <div>
                <span className="dl-quality-icon dl-quality-warn">
                  <AlertTriangle size={17} aria-hidden="true" />
                </span>
                <div>
                  <strong>{quality.missingCells}</strong>
                  <span>Missing cells</span>
                </div>
              </div>
              <div>
                <span className="dl-quality-icon dl-quality-warn">
                  <ShieldAlert size={17} aria-hidden="true" />
                </span>
                <div>
                  <strong>{quality.duplicateRows}</strong>
                  <span>Duplicate rows</span>
                </div>
              </div>
              <div>
                <span className="dl-quality-icon dl-quality-ok">
                  <Check size={17} aria-hidden="true" />
                </span>
                <div>
                  <strong>{quality.outliers.length}</strong>
                  <span>Columns with potential outliers</span>
                </div>
              </div>
            </div>
            {quality.outliers.length > 0 && (
              <ul className="dl-warning-list">
                {quality.outliers.map((item) => (
                  <li key={item}>
                    <AlertTriangle size={14} aria-hidden="true" /> {item}
                  </li>
                ))}
              </ul>
            )}
            <p className="dl-inline-note">
              Outliers are flagged using the 1.5 × IQR rule and are a review prompt, not proof of
              invalid data.
            </p>
          </Panel>
          <Panel>
            <SectionHeader title="Columns needing attention" description="Missing-value counts." />
            {columnProfiles.filter((profile) => profile.missing > 0).length ? (
              <ul className="dl-warning-list">
                {columnProfiles
                  .filter((profile) => profile.missing > 0)
                  .map((profile) => (
                    <li key={profile.column.name}>
                      <AlertTriangle size={14} aria-hidden="true" />
                      <strong>{profile.column.name}</strong>: {profile.missing} missing of{' '}
                      {profile.nonNull + profile.missing}
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="dl-inline-note">No missing values were detected in this dataset.</p>
            )}
          </Panel>
        </div>
      )}

      {tab === 'statistics' && (
        <Panel>
          <SectionHeader
            title="Descriptive statistics"
            description="Deterministic summaries calculated from the current sample records."
          />
          {numericColumns.length ? (
            <div className="dl-table-wrap">
              <table className="dl-table">
                <thead>
                  <tr>
                    <th scope="col">Column</th>
                    <th scope="col">N</th>
                    <th scope="col">Mean</th>
                    <th scope="col">Median</th>
                    <th scope="col">SD</th>
                    <th scope="col">Min</th>
                    <th scope="col">Q1</th>
                    <th scope="col">Q3</th>
                    <th scope="col">Max</th>
                  </tr>
                </thead>
                <tbody>
                  {numericColumns.map((column) => {
                    const numeric = numericValues(dataset.records, column.name);
                    const summary = summarize(numeric.values, numeric.missing);
                    return (
                      <tr key={column.name}>
                        <td>
                          <strong>{column.name}</strong>
                        </td>
                        <td>{summary.count}</td>
                        <td>{formatNumber(summary.mean)}</td>
                        <td>{formatNumber(summary.median)}</td>
                        <td>{formatNumber(summary.stdDev)}</td>
                        <td>{formatNumber(summary.min)}</td>
                        <td>{formatNumber(summary.q1)}</td>
                        <td>{formatNumber(summary.q3)}</td>
                        <td>{formatNumber(summary.max)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No numeric columns"
              description="Descriptive statistics become available when the dataset includes numeric or integer columns."
            />
          )}
          {numericColumns.length >= 2 && (
            <>
              <h3 className="dl-subheading">Correlation matrix (Pearson r)</h3>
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
                    {correlationMatrix(
                      numericColumns.map((column) => ({ key: column.name, label: column.name })),
                      dataset.records,
                    ).map((row) => (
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
            </>
          )}
          {columns.some((column) => column.type === 'text') && (
            <>
              <h3 className="dl-subheading">Frequency distribution preview</h3>
              <div className="dl-frequency-grid">
                {columns
                  .filter((column) => column.type === 'text')
                  .slice(0, 2)
                  .map((column) => (
                    <div key={column.name}>
                      <strong>{column.name}</strong>
                      <ul>
                        {frequencyDistribution(
                          dataset.records.map((record) => record[column.name] ?? null),
                          5,
                        ).map((bin) => (
                          <li key={bin.label}>
                            <span>{bin.label}</span>
                            <span>
                              {bin.count} ({bin.percent.toFixed(1)}%)
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            </>
          )}
        </Panel>
      )}

      {tab === 'transformations' && (
        <div className="dl-transform-grid">
          <Panel>
            <SectionHeader
              title="Apply a transformation"
              description="Changes apply only to this browser’s local copy."
            />
            <div className="dl-form-grid">
              <FormField label="Transformation" htmlFor="transform-kind">
                <Select
                  id="transform-kind"
                  value={transformKind}
                  onChange={(event) => {
                    setTransformKind(event.target.value);
                    setTransformError('');
                  }}
                >
                  <option>Remove duplicates</option>
                  <option>Rename column</option>
                  <option>Remove column</option>
                  <option>Handle missing values</option>
                </Select>
              </FormField>
              {transformKind !== 'Remove duplicates' && (
                <FormField label="Column" htmlFor="transform-column">
                  <Select
                    id="transform-column"
                    value={transformColumn}
                    onChange={(event) => setTransformColumn(event.target.value)}
                  >
                    <option value="">Choose a column</option>
                    {columns.map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name}
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}
              {transformKind === 'Rename column' && (
                <FormField label="New column name" htmlFor="transform-new-name">
                  <Input
                    id="transform-new-name"
                    value={transformNewName}
                    onChange={(event) => setTransformNewName(event.target.value)}
                  />
                </FormField>
              )}
            </div>
            {transformError && (
              <p className="dl-field-error" role="alert">
                {transformError}
              </p>
            )}
            <div className="dl-form-actions">
              <Button type="button" onClick={applyTransformation}>
                <Play size={15} aria-hidden="true" />
                Apply transformation
              </Button>
            </div>
            <p className="dl-inline-note">
              <AlertTriangle size={14} aria-hidden="true" /> These are simple preview operations.
              More advanced cleaning, normalisation and encoding belong in the future backend
              processing service.
            </p>
          </Panel>
          <Panel>
            <SectionHeader
              title="Transformation history"
              description="Undo an operation applied in this session."
            />
            {history.length ? (
              <ul className="dl-history-list">
                {history.map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>{item.label}</strong>
                      <p>{item.detail}</p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="small"
                      onClick={() => undoTransformation(item.id)}
                    >
                      <Undo2 size={14} aria-hidden="true" />
                      Undo
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty
                title="No transformations yet"
                description="Applied transformations from this session will appear here with an option to undo."
              />
            )}
          </Panel>
        </div>
      )}

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="dialog-content d-portal d-dialog">
          <DialogTitle>Edit dataset name</DialogTitle>
          <DialogDescription>Rename this local sample dataset.</DialogDescription>
          <FormField label="Dataset name" htmlFor="rename-dataset">
            <Input
              id="rename-dataset"
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
            />
          </FormField>
          <div className="dl-dialog-actions">
            <Button type="button" variant="secondary" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!renameValue.trim()) return;
                workspace.renameDataset(dataset.id, renameValue.trim());
                setRenameOpen(false);
                setFeedback('Dataset renamed locally.');
              }}
            >
              Save name
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="dialog-content d-portal d-dialog">
          <DialogTitle>Delete this dataset?</DialogTitle>
          <DialogDescription>
            This removes the dataset and its associated sample visualizations and reports from this
            browser. Nothing is deleted from a server.
          </DialogDescription>
          <div className="dl-dialog-actions">
            <Button type="button" variant="secondary" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                workspace.deleteDataset(dataset.id);
                router.push('/dashboard/datalab');
              }}
            >
              <Trash2 size={15} aria-hidden="true" />
              Delete dataset
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </DataLabLayout>
  );
}
