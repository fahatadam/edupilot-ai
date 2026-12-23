import type { DataLabColumn, DataLabDataset } from '@/types/datalab';

export interface ParsedCsvResult {
  columns: DataLabColumn[];
  records: Record<string, string | number | boolean | null>[];
  errors: string[];
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]!;
    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      cells.push(current);
      current = '';
    } else {
      current += character;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

function inferColumn(values: string[]): DataLabColumn['type'] {
  const present = values.filter((value) => value !== '');
  if (!present.length) return 'text';
  if (present.every((value) => /^-?\d+$/.test(value))) return 'integer';
  if (present.every((value) => /^-?\d+(\.\d+)?$/.test(value))) return 'number';
  if (present.every((value) => /^\d{4}-\d{2}-\d{2}$/.test(value))) return 'date';
  if (present.every((value) => /^(true|false)$/i.test(value))) return 'boolean';
  return 'text';
}

function coerce(value: string, type: DataLabColumn['type']): string | number | boolean | null {
  if (value === '') return null;
  if (type === 'integer' || type === 'number') {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  if (type === 'boolean') return value.toLowerCase() === 'true';
  return value;
}

/** Parse a small local CSV file. This never leaves the browser. */
export function parseCsv(text: string, maxRows = 500): ParsedCsvResult {
  const errors: string[] = [];
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length < 2) {
    return {
      columns: [],
      records: [],
      errors: ['The file needs a header row and at least one data row.'],
    };
  }
  const headers = splitCsvLine(lines[0]!);
  if (headers.length < 1 || headers.some((header) => !header)) {
    return { columns: [], records: [], errors: ['Every column needs a header name.'] };
  }
  if (new Set(headers).size !== headers.length) {
    errors.push('Duplicate column names were renamed automatically.');
  }
  const uniqueHeaders = headers.map((header, index) => {
    if (headers.indexOf(header) === index) return header;
    return `${header}_${index + 1}`;
  });
  const rawRows = lines.slice(1, maxRows + 1).map(splitCsvLine);
  if (lines.length - 1 > maxRows) {
    errors.push(`Only the first ${maxRows} rows were imported in preview mode.`);
  }
  const ragged = rawRows.some((row) => row.length !== uniqueHeaders.length);
  if (ragged) errors.push('Some rows had a different number of columns and were padded.');

  const columns: DataLabColumn[] = uniqueHeaders.map((name, columnIndex) => {
    const values = rawRows.map((row) => row[columnIndex] ?? '');
    return { name, type: inferColumn(values) };
  });

  const records = rawRows.map((row) => {
    const record: Record<string, string | number | boolean | null> = {};
    columns.forEach((column, columnIndex) => {
      record[column.name] = coerce(row[columnIndex] ?? '', column.type);
    });
    return record;
  });

  return { columns, records, errors };
}

export function importedDatasetFromCsv(
  name: string,
  description: string,
  category: string,
  parsed: ParsedCsvResult,
): DataLabDataset {
  return {
    id: `dataset-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`,
    name,
    description,
    category,
    fileType: 'CSV',
    rows: parsed.records.length,
    columns: parsed.columns,
    records: parsed.records,
    updatedAt: new Date().toISOString(),
    status: 'Imported locally',
    isSample: true,
    sourceNote: 'Imported from a local file in preview mode. The file stayed in this browser.',
  };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
