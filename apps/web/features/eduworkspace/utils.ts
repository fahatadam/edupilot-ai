import type { ResourceFile, ResourceFileType } from '@/types/eduworkspace';

export const RESOURCE_ACCEPT =
  '.pdf,.docx,.pptx,.xlsx,.csv,.png,.jpg,.jpeg,.txt,text/plain,text/csv,application/pdf,image/png,image/jpeg';

export function todayIso() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

export function addDaysIso(dateValue: string, days: number) {
  const date = new Date(`${dateValue}T12:00:00`);
  date.setDate(date.getDate() + days);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

export function formatDate(dateValue: string, options?: Intl.DateTimeFormatOptions) {
  if (!dateValue) return 'Not set';
  const date = new Date(dateValue.length === 10 ? `${dateValue}T12:00:00` : dateValue);
  if (Number.isNaN(date.getTime())) return dateValue;
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatDateTime(dateValue: string) {
  return formatDate(dateValue, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function countWords(value: string) {
  const plain = value
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .trim();
  return plain ? plain.split(/\s+/).filter(Boolean).length : 0;
}

export function isOverdue(dueDate: string, completed = false) {
  if (completed || !dueDate) return false;
  const due = new Date(`${dueDate}T23:59:59`);
  return due.getTime() < Date.now();
}

export function isDueToday(dueDate: string) {
  return dueDate === todayIso();
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8',
) {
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

export function fileExtension(filename: string) {
  const match = /\.([^.]+)$/.exec(filename.toLowerCase());
  return match?.[1] ?? '';
}

export function resourceTypeFromName(filename: string): ResourceFileType {
  switch (fileExtension(filename)) {
    case 'pdf':
      return 'PDF';
    case 'doc':
    case 'docx':
      return 'DOCX';
    case 'ppt':
    case 'pptx':
      return 'PPTX';
    case 'xls':
    case 'xlsx':
      return 'XLSX';
    case 'csv':
      return 'CSV';
    case 'png':
      return 'PNG';
    case 'jpg':
    case 'jpeg':
      return 'JPG';
    case 'txt':
    case 'md':
      return 'TXT';
    default:
      return 'OTHER';
  }
}

export function previewKindFromType(
  type: ResourceFileType,
): Pick<ResourceFile, 'previewKind'>['previewKind'] {
  if (type === 'PDF') return 'pdf';
  if (type === 'PNG' || type === 'JPG') return 'image';
  if (type === 'TXT') return 'text';
  if (type === 'CSV' || type === 'XLSX') return 'spreadsheet';
  return 'none';
}

export function slugifyFilename(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function priorityTone(priority: string): 'blue' | 'green' | 'amber' | 'neutral' | 'violet' {
  if (priority === 'Urgent' || priority === 'High') return 'amber';
  if (priority === 'Medium') return 'blue';
  if (priority === 'Low') return 'green';
  return 'neutral';
}
