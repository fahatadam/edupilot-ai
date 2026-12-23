'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Info, Trash2, Upload } from 'lucide-react';
import { Button, Input, Select, Textarea } from '@edupilot/ui';
import { Chip, FormField, Panel, SectionHeader } from '@/components/dashboard/primitives';
import { DataLabLayout } from '@/features/datalab/components/datalab-shell';
import { useDataLab } from '@/features/datalab/datalab-context';
import { importedDatasetFromCsv, parseCsv, type ParsedCsvResult } from '@/features/datalab/csv';

const supportedFormats = ['.csv', '.txt', '.json', '.xlsx', '.xls'];
const previewRows = 6;

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extensionOf(name: string) {
  const index = name.lastIndexOf('.');
  return index === -1 ? '' : name.slice(index).toLowerCase();
}

export function DataLabUpload() {
  const router = useRouter();
  const { addDataset } = useDataLab();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [parseError, setParseError] = useState('');
  const [parsed, setParsed] = useState<ParsedCsvResult | null>(null);
  const [status, setStatus] = useState<'idle' | 'reading' | 'ready' | 'unsupported'>('idle');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Education');
  const [visibility, setVisibility] = useState('Private to me');
  const [nameError, setNameError] = useState('');
  const [feedback, setFeedback] = useState('');

  const dataTypes = useMemo(() => {
    if (!parsed) return [];
    return parsed.columns.map((column) => ({
      ...column,
      missing: parsed.records.filter(
        (record) =>
          record[column.name] === null ||
          record[column.name] === undefined ||
          record[column.name] === '',
      ).length,
      duplicates: new Set(parsed.records.map((record) => String(record[column.name]))).size,
    }));
  }, [parsed]);

  const duplicateRecords = useMemo(() => {
    if (!parsed) return 0;
    const seen = new Set<string>();
    let duplicates = 0;
    for (const record of parsed.records) {
      const key = JSON.stringify(record);
      if (seen.has(key)) duplicates += 1;
      else seen.add(key);
    }
    return duplicates;
  }, [parsed]);

  async function handleFile(nextFile: File | null) {
    setFeedback('');
    setParseError('');
    setParsed(null);
    setStatus('idle');
    setFile(nextFile);
    if (!nextFile) return;
    const extension = extensionOf(nextFile.name);
    if (!supportedFormats.includes(extension)) {
      setStatus('unsupported');
      setParseError(
        `The file type ${extension || 'unknown'} is not supported in preview mode. Use CSV for local parsing.`,
      );
      return;
    }
    if (extension !== '.csv') {
      setStatus('unsupported');
      setParseError(
        `${extension.toUpperCase()} preview parsing is not implemented in this browser. The backend import workflow will support it later; use a CSV file to preview calculations now.`,
      );
      return;
    }
    if (nextFile.size > 2 * 1024 * 1024) {
      setStatus('unsupported');
      setParseError(
        'Preview imports are limited to 2 MB. Larger files will require the backend import service.',
      );
      return;
    }
    setStatus('reading');
    try {
      const text = await nextFile.text();
      const result = parseCsv(text);
      if (result.errors.length && !result.records.length) {
        setStatus('unsupported');
        setParseError(result.errors.join(' '));
        return;
      }
      setParsed(result);
      setStatus('ready');
      setName(nextFile.name.replace(/\.[^.]+$/, ''));
      setDescription('');
      if (!result.errors.length) setFeedback('');
    } catch {
      setStatus('unsupported');
      setParseError('The file could not be read. Check that it is a valid UTF-8 CSV export.');
    }
  }

  function handleImport() {
    if (!parsed || !parsed.records.length) return;
    if (!name.trim()) {
      setNameError('Enter a dataset name.');
      return;
    }
    setNameError('');
    const dataset = importedDatasetFromCsv(
      name.trim(),
      description.trim() || 'Locally imported dataset for preview exploration.',
      category,
      parsed,
    );
    addDataset({
      ...dataset,
      sourceNote: `${dataset.sourceNote} Visibility setting: ${visibility}.`,
    });
    router.push(`/dashboard/datalab/datasets/${dataset.id}`);
  }

  return (
    <DataLabLayout
      eyebrow="DATALAB · DATASET UPLOAD"
      title="Upload a dataset"
      description="Select a small local file, preview detected columns and confirm the import. Files stay in this browser; nothing is sent to an external service."
      breadcrumb="Upload"
      actions={
        <Button variant="secondary" onClick={() => inputRef.current?.click()}>
          <Upload size={15} aria-hidden="true" />
          Browse files
        </Button>
      }
    >
      <div className="dl-upload-grid">
        <div className="dl-upload-main">
          <Panel>
            <SectionHeader
              title="Choose a file"
              description="Drag and drop a file here or browse from your device."
            />
            <div
              className={`dl-dropzone ${dragging ? 'dl-dropzone-active' : ''}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                void handleFile(event.dataTransfer.files[0] ?? null);
              }}
            >
              <span className="dl-dropzone-icon">
                <FileSpreadsheet size={28} aria-hidden="true" />
              </span>
              <h3>Drop your data file here</h3>
              <p>
                Supported in preview: CSV up to 2 MB. Prepared for future backend import: XLSX, XLS,
                JSON and TXT.
              </p>
              <Button type="button" variant="secondary" onClick={() => inputRef.current?.click()}>
                Browse files
              </Button>
              <input
                ref={inputRef}
                type="file"
                className="sr-only"
                accept={supportedFormats.join(',')}
                aria-label="Choose a dataset file"
                onChange={(event) => void handleFile(event.target.files?.[0] ?? null)}
              />
            </div>

            {file && (
              <div className="dl-file-card">
                <div>
                  <strong>{file.name}</strong>
                  <p>
                    {extensionOf(file.name).toUpperCase().replace('.', '') || 'Unknown'} ·{' '}
                    {formatBytes(file.size)}
                  </p>
                </div>
                <div className="dl-file-status">
                  {status === 'reading' && <Chip tone="neutral">Reading locally…</Chip>}
                  {status === 'ready' && <Chip tone="green">Parsed locally</Chip>}
                  {status === 'unsupported' && (
                    <Chip tone="amber">
                      <AlertTriangle size={12} aria-hidden="true" /> Not processed
                    </Chip>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove selected file"
                    onClick={() => void handleFile(null)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}

            {parseError && (
              <div className="dl-alert dl-alert-warning" role="alert">
                <Info size={16} aria-hidden="true" />
                <p>{parseError}</p>
              </div>
            )}
            {feedback && (
              <div className="dl-alert dl-alert-success" role="status">
                <CheckCircle2 size={16} aria-hidden="true" />
                <p>{feedback}</p>
              </div>
            )}
          </Panel>

          {parsed && (
            <>
              <Panel>
                <SectionHeader
                  title="Dataset preview"
                  description={`Showing the first ${Math.min(previewRows, parsed.records.length)} of ${parsed.records.length} rows.`}
                />
                <div className="dl-preview-stats">
                  <div>
                    <span>Rows</span>
                    <strong>{parsed.records.length}</strong>
                  </div>
                  <div>
                    <span>Columns</span>
                    <strong>{parsed.columns.length}</strong>
                  </div>
                  <div>
                    <span>Missing cells</span>
                    <strong>{dataTypes.reduce((sum, column) => sum + column.missing, 0)}</strong>
                  </div>
                  <div>
                    <span>Duplicate rows</span>
                    <strong>{duplicateRecords}</strong>
                  </div>
                </div>
                <div className="dl-table-wrap">
                  <table className="dl-table dl-table-preview">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        {dataTypes.map((column) => (
                          <th scope="col" key={column.name}>
                            {column.name}
                            <small>{column.type}</small>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.records.slice(0, previewRows).map((record, index) => (
                        <tr key={index}>
                          <td>{index + 1}</td>
                          {dataTypes.map((column) => (
                            <td key={column.name}>
                              {record[column.name] === null || record[column.name] === undefined ? (
                                <span className="dl-missing">Missing</span>
                              ) : (
                                String(record[column.name])
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {parsed.errors.length > 0 && (
                  <ul className="dl-warning-list">
                    {parsed.errors.map((error) => (
                      <li key={error}>
                        <AlertTriangle size={14} aria-hidden="true" /> {error}
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel>
                <SectionHeader
                  title="Import configuration"
                  description="Set a title and context for the dataset before saving it locally."
                />
                <div className="dl-form-grid">
                  <FormField label="Dataset name *" htmlFor="dataset-name" error={nameError}>
                    <Input
                      id="dataset-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      aria-invalid={Boolean(nameError)}
                    />
                  </FormField>
                  <FormField label="Academic category" htmlFor="dataset-category">
                    <Select
                      id="dataset-category"
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                    >
                      <option>Education</option>
                      <option>Higher Education</option>
                      <option>Research Methods</option>
                      <option>Agriculture</option>
                      <option>Social Science</option>
                      <option>Engineering</option>
                    </Select>
                  </FormField>
                  <FormField label="Description" htmlFor="dataset-description" optional>
                    <Textarea
                      id="dataset-description"
                      rows={3}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Describe what the dataset contains and how it will be used."
                    />
                  </FormField>
                  <FormField label="Visibility" htmlFor="dataset-visibility">
                    <Select
                      id="dataset-visibility"
                      value={visibility}
                      onChange={(event) => setVisibility(event.target.value)}
                    >
                      <option>Private to me</option>
                      <option>Share with a research project later</option>
                    </Select>
                  </FormField>
                </div>
                <div className="dl-form-actions">
                  <Button type="button" variant="secondary" onClick={() => void handleFile(null)}>
                    Cancel
                  </Button>
                  <Button type="button" onClick={handleImport}>
                    <CheckCircle2 size={15} aria-hidden="true" />
                    Import dataset
                  </Button>
                </div>
              </Panel>
            </>
          )}
        </div>

        <aside className="dl-upload-side">
          <Panel>
            <SectionHeader title="Format notes" description="What works in this preview." />
            <ul className="dl-format-list">
              {supportedFormats.map((format) => (
                <li key={format}>
                  <strong>{format.replace('.', '').toUpperCase()}</strong>
                  <span>
                    {format === '.csv'
                      ? 'Parsed locally in the browser for small files.'
                      : 'Interface ready; backend import pending.'}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <SectionHeader title="Data handling" description="Privacy in preview mode." />
            <p className="dl-inline-note">
              Files you select are read in this browser and never uploaded. Imported records are
              stored in local storage alongside the fictional sample datasets. Clear this browser’s
              site data to remove them.
            </p>
          </Panel>
        </aside>
      </div>
    </DataLabLayout>
  );
}
