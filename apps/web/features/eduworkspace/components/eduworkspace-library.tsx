'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Download,
  Eye,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderInput,
  FolderPlus,
  Image as ImageIcon,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Rows3,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button, Input, Select } from '@edupilot/ui';
import {
  Chip,
  DemoLabel,
  Panel,
  ProgressBar,
  SectionHeader,
} from '@/components/dashboard/primitives';
import {
  EduWorkspaceConfirm,
  EduWorkspaceDialog,
  EduWorkspaceEmpty,
  EduWorkspaceLayout,
} from '@/features/eduworkspace/components/eduworkspace-shell';
import { useEduWorkspace } from '@/features/eduworkspace/eduworkspace-context';
import {
  RESOURCE_ACCEPT,
  downloadTextFile,
  fileExtension,
  formatBytes,
  formatDate,
  previewKindFromType,
  resourceTypeFromName,
  slugifyFilename,
} from '@/features/eduworkspace/utils';
import type { ResourceFile, ResourceFileType } from '@/types/eduworkspace';

const resourceCategories: (
  'All Files' | ResourceFileType | 'Research Materials' | 'Lecture Materials'
)[] = [
  'All Files',
  'PDF',
  'DOCX',
  'PPTX',
  'XLSX',
  'CSV',
  'PNG',
  'JPG',
  'TXT',
  'Research Materials',
  'Lecture Materials',
  'OTHER',
];

interface UploadEntry {
  id: string;
  name: string;
  size: number;
  type: ResourceFileType;
  progress: number;
  status: 'validating' | 'reading' | 'ready' | 'error';
  message: string;
  previewKind: ResourceFile['previewKind'];
  content?: string;
  previewUrl?: string;
  file?: File;
}

interface FolderFormState {
  id: string | null;
  name: string;
}

function parseCsvPreview(content: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (char === '"') {
      if (quoted && content[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && content[index + 1] === '\n') index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows.slice(0, 15);
}

function categoryForResource(resource: ResourceFile) {
  if (resource.sourceModule === 'ResearchMate') return 'Research Materials';
  if (resource.sourceModule === 'DataLab') return 'Research Materials';
  if (resource.folderId === 'folder-lectures') return 'Lecture Materials';
  return resource.fileType;
}

function fileIcon(type: ResourceFileType) {
  if (type === 'PNG' || type === 'JPG') return FileImage;
  if (type === 'XLSX' || type === 'CSV') return FileSpreadsheet;
  if (type === 'PDF' || type === 'DOCX' || type === 'TXT') return FileText;
  return File;
}

export function EduWorkspaceLibrary() {
  const {
    state,
    addFolder,
    renameFolder,
    deleteFolder,
    createResource,
    updateResource,
    deleteResource,
    moveResource,
  } = useEduWorkspace();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState<(typeof resourceCategories)[number]>('All Files');
  const [folderFilter, setFolderFilter] = useState<string | 'all' | 'unfiled'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent' | 'name' | 'size'>('recent');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [statusMessage, setStatusMessage] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [uploadProjectId, setUploadProjectId] = useState('');
  const [uploadEntries, setUploadEntries] = useState<UploadEntry[]>([]);
  const uploadEntriesRef = useRef<UploadEntry[]>([]);
  const [folderForm, setFolderForm] = useState<FolderFormState | null>(null);
  const [folderError, setFolderError] = useState('');
  const [deleteResourceTarget, setDeleteResourceTarget] = useState<ResourceFile | null>(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<ResourceFile | null>(null);
  const [moveFolderId, setMoveFolderId] = useState('');
  const [previewResource, setPreviewResource] = useState<ResourceFile | null>(null);
  const [previewEntry, setPreviewEntry] = useState<UploadEntry | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('upload') === '1') setUploadOpen(true);
  }, []);

  useEffect(() => {
    uploadEntriesRef.current = uploadEntries;
  }, [uploadEntries]);

  useEffect(
    () => () => {
      uploadEntriesRef.current.forEach((entry) => {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      });
      // Clean up object URLs only when the library unmounts, not on every list update.
    },
    [],
  );

  const storageUsed = state.resources.reduce((total, resource) => total + resource.sizeBytes, 0);
  const recentUploads = state.resources.filter(
    (resource) => Date.now() - new Date(resource.uploadedAt).getTime() < 14 * 24 * 60 * 60 * 1000,
  ).length;
  const sharedResources = state.resources.filter((resource) => resource.shared).length;

  const visibleResources = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return state.resources
      .filter((resource) => {
        if (category === 'All Files') return !resource.archived;
        if (resource.archived) return false;
        return categoryForResource(resource) === category;
      })
      .filter((resource) => {
        if (folderFilter === 'all') return true;
        if (folderFilter === 'unfiled') return resource.folderId === null;
        return resource.folderId === folderFilter;
      })
      .filter((resource) => {
        if (!cleanQuery) return true;
        const folder = state.folders.find((item) => item.id === resource.folderId)?.name ?? '';
        return `${resource.name} ${resource.fileType} ${folder} ${resource.owner}`
          .toLowerCase()
          .includes(cleanQuery);
      })
      .sort((first, second) => {
        if (sort === 'name') return first.name.localeCompare(second.name);
        if (sort === 'size') return second.sizeBytes - first.sizeBytes;
        return second.uploadedAt.localeCompare(first.uploadedAt);
      });
  }, [category, folderFilter, query, sort, state.folders, state.resources]);

  function announce(message: string) {
    setStatusMessage(message);
  }

  function handleFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (!files.length) return;
    const nextEntries: UploadEntry[] = files.map((file) => {
      const type = resourceTypeFromName(file.name);
      const allowed = ['PDF', 'DOCX', 'PPTX', 'XLSX', 'CSV', 'PNG', 'JPG', 'TXT'];
      if (!allowed.includes(type)) {
        return {
          id: `${file.name}-${file.size}-${Math.random()}`,
          name: file.name,
          size: file.size,
          type,
          progress: 0,
          status: 'error',
          message: 'Unsupported format. Use PDF, DOCX, PPTX, XLSX, CSV, PNG, JPG or TXT.',
          previewKind: 'none',
          file,
        };
      }
      if (file.size > 10 * 1024 * 1024) {
        return {
          id: `${file.name}-${file.size}-${Math.random()}`,
          name: file.name,
          size: file.size,
          type,
          progress: 0,
          status: 'error',
          message: 'File is larger than the 10 MB local preview limit.',
          previewKind: 'none',
          file,
        };
      }
      return {
        id: `${file.name}-${file.size}-${Math.random()}`,
        name: file.name,
        size: file.size,
        type,
        progress: 0,
        status: 'validating',
        message: 'Ready for local preview.',
        previewKind: previewKindFromType(type),
        file,
      };
    });
    setUploadEntries((current) => [...current, ...nextEntries]);
    nextEntries.forEach((entry) => {
      if (entry.status === 'error' || !entry.file) return;
      prepareEntry(entry);
    });
  }

  function prepareEntry(entry: UploadEntry) {
    const file = entry.file;
    if (!file) return;
    if (entry.type === 'TXT' || entry.type === 'CSV') {
      const reader = new FileReader();
      reader.onprogress = (event) => {
        if (!event.lengthComputable) return;
        const progress = Math.min(95, Math.round((event.loaded / event.total) * 100));
        setUploadEntries((current) =>
          current.map((item) =>
            item.id === entry.id ? { ...item, status: 'reading', progress } : item,
          ),
        );
      };
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        setUploadEntries((current) =>
          current.map((item) =>
            item.id === entry.id
              ? {
                  ...item,
                  content: text,
                  progress: 100,
                  status: 'ready',
                  message:
                    entry.type === 'CSV'
                      ? 'CSV will be previewed locally as a small table. Stored in browser metadata only.'
                      : 'Text preview available locally. Stored in browser preview only.',
                }
              : item,
          ),
        );
      };
      reader.onerror = () => {
        setUploadEntries((current) =>
          current.map((item) =>
            item.id === entry.id
              ? { ...item, status: 'error', message: 'Could not read this file locally.' }
              : item,
          ),
        );
      };
      reader.readAsText(file);
      return;
    }
    if (entry.type === 'PNG' || entry.type === 'JPG' || entry.type === 'PDF') {
      const previewUrl = URL.createObjectURL(file);
      setUploadEntries((current) =>
        current.map((item) =>
          item.id === entry.id
            ? {
                ...item,
                previewUrl,
                progress: 100,
                status: 'ready',
                message:
                  item.type === 'PDF'
                    ? 'Local browser PDF preview available when opened. No file is uploaded.'
                    : 'Image preview available. No file is uploaded.',
              }
            : item,
        ),
      );
      return;
    }
    setUploadEntries((current) =>
      current.map((item) =>
        item.id === entry.id
          ? {
              ...item,
              progress: 100,
              status: 'ready',
              previewKind: 'none',
              message: `${entry.type} metadata will be saved locally. Content preview is not supported in browser preview.`,
            }
          : item,
      ),
    );
  }

  function removeEntry(id: string) {
    setUploadEntries((current) => {
      const target = current.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((item) => item.id !== id);
    });
  }

  function saveUploadEntries() {
    const ready = uploadEntries.filter((entry) => entry.status === 'ready');
    if (!ready.length) {
      announce('Select at least one valid file before uploading.');
      return;
    }
    ready.forEach((entry) => {
      createResource({
        name: entry.name,
        fileType: entry.type,
        sizeBytes: entry.size,
        folderId: uploadFolderId || null,
        owner: 'Preview student',
        starred: false,
        archived: false,
        shared: false,
        previewKind: entry.previewKind,
        content: entry.content,
        projectId: uploadProjectId || undefined,
        sourceModule: 'EduWorkspace',
      });
      if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
    });
    setPreviewEntry(null);
    setUploadEntries([]);
    setUploadOpen(false);
    announce(
      `Added ${ready.length} local file(s) to the preview library. No files left this browser.`,
    );
  }

  function handleFolderSubmit() {
    if (!folderForm) return;
    const clean = folderForm.name.trim();
    if (!clean) {
      setFolderError('Enter a folder name.');
      return;
    }
    if (folderForm.id) renameFolder(folderForm.id, clean);
    else addFolder(clean);
    setFolderError('');
    setFolderForm(null);
    announce(
      folderForm.id
        ? 'Folder renamed in this browser preview.'
        : 'Folder created in this browser preview.',
    );
  }

  function downloadResource(resource: ResourceFile) {
    if (!resource.content) {
      announce(`"${resource.name}" has no local text content to download in preview mode.`);
      return;
    }
    const extension = resource.fileType === 'CSV' ? 'csv' : 'txt';
    const filename = `${slugifyFilename(resource.name.replace(/\.[^.]+$/, '')) || 'resource'}.${extension}`;
    downloadTextFile(
      filename,
      resource.content,
      resource.fileType === 'CSV' ? 'text/csv' : 'text/plain',
    );
    announce(`Downloaded ${filename} locally.`);
  }

  return (
    <EduWorkspaceLayout
      title="File and Resource Library"
      description="Organise academic files, research materials, lecture resources and module references in a local preview library."
      breadcrumb="File and Resource Library"
      actions={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setFolderError('');
              setFolderForm({ id: null, name: '' });
            }}
          >
            <FolderPlus size={15} aria-hidden="true" />
            New folder
          </Button>
          <Button onClick={() => setUploadOpen(true)}>
            <Upload size={15} aria-hidden="true" />
            Upload Resource
          </Button>
        </>
      }
    >
      {statusMessage && (
        <p className="ew-status-note" role="status">
          {statusMessage}
        </p>
      )}

      <section className="ew-stat-grid" aria-label="Library overview">
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <File size={18} />
          </span>
          <div>
            <span>Total Files</span>
            <strong>{state.resources.length}</strong>
            <small>Sample and local files</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <FileSpreadsheet size={18} />
          </span>
          <div>
            <span>Storage Used</span>
            <strong>{formatBytes(storageUsed)}</strong>
            <small>Calculated from listed file sizes</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Upload size={18} />
          </span>
          <div>
            <span>Recent Uploads</span>
            <strong>{recentUploads}</strong>
            <small>Added in last 14 days</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <FolderInput size={18} />
          </span>
          <div>
            <span>Shared Resources</span>
            <strong>{sharedResources}</strong>
            <small>Marked shared in sample data</small>
          </div>
        </div>
      </section>

      <div className="ew-category-row" role="tablist" aria-label="Resource categories">
        {resourceCategories.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={category === item}
            key={item}
            className={category === item ? 'ew-pill-active' : ''}
            onClick={() => setCategory(item)}
          >
            {item === 'OTHER' ? 'Other Files' : item}
          </button>
        ))}
      </div>

      <div className="ew-library-layout">
        <aside className="ew-folder-sidebar">
          <Panel>
            <SectionHeader title="Folders" description="Organise the local preview library." />
            <div className="ew-folder-list">
              <button
                type="button"
                className={folderFilter === 'all' ? 'ew-folder-active' : ''}
                onClick={() => setFolderFilter('all')}
              >
                <FolderInput size={15} aria-hidden="true" />
                All folders
                <span>{state.resources.filter((resource) => !resource.archived).length}</span>
              </button>
              <button
                type="button"
                className={folderFilter === 'unfiled' ? 'ew-folder-active' : ''}
                onClick={() => setFolderFilter('unfiled')}
              >
                Unfiled
                <span>
                  {state.resources.filter((resource) => resource.folderId === null).length}
                </span>
              </button>
              {state.folders.map((folder) => (
                <div className="ew-folder-row" key={folder.id}>
                  <button
                    type="button"
                    className={folderFilter === folder.id ? 'ew-folder-active' : ''}
                    onClick={() => setFolderFilter(folder.id)}
                  >
                    {folder.name}
                    <span>
                      {state.resources.filter((resource) => resource.folderId === folder.id).length}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Rename folder ${folder.name}`}
                    onClick={() => {
                      setFolderError('');
                      setFolderForm({ id: folder.id, name: folder.name });
                    }}
                  >
                    <Pencil size={13} aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete folder ${folder.name}`}
                    onClick={() => setDeleteFolderTarget(folder.id)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>
          </Panel>
          <Panel>
            <SectionHeader
              title="Cross-module access"
              description="Reference other EduPilot modules by id."
            />
            <div className="ew-quick-link-list">
              <Link href="/dashboard/researchmate">
                <FileText size={14} aria-hidden="true" />
                ResearchMate materials
              </Link>
              <Link href="/dashboard/datalab">
                <FileSpreadsheet size={14} aria-hidden="true" />
                DataLab datasets and reports
              </Link>
              <Link href="/dashboard/workspace/documents">
                <FileText size={14} aria-hidden="true" />
                EduWorkspace documents
              </Link>
              <Link href="/dashboard/workspace/projects">
                <FolderInput size={14} aria-hidden="true" />
                Academic project resources
              </Link>
            </div>
            <p className="ew-inline-note">
              Preview mode does not fetch or duplicate records from ResearchMate or DataLab.
              Connected resource access must stay within each module authorization boundary.
            </p>
          </Panel>
          <Panel>
            <SectionHeader
              title="Preview support"
              description="What can be viewed in browser preview."
            />
            <ul className="ew-format-list">
              <li>
                <strong>TXT</strong>
                <span>Text preview and local download.</span>
              </li>
              <li>
                <strong>CSV</strong>
                <span>Small parsed table preview and local download.</span>
              </li>
              <li>
                <strong>PNG / JPG</strong>
                <span>Image preview for local uploads in this session.</span>
              </li>
              <li>
                <strong>PDF</strong>
                <span>Browser preview for uploaded local files when supported.</span>
              </li>
              <li>
                <strong>DOCX / PPTX / XLSX</strong>
                <span>Metadata only; content preview pending backend processing.</span>
              </li>
            </ul>
            <DemoLabel>Files never leave this browser</DemoLabel>
          </Panel>
        </aside>

        <div className="ew-library-main">
          <Panel>
            <div className="ew-documents-toolbar">
              <div className="ew-search-field">
                <Search size={15} aria-hidden="true" />
                <Input
                  aria-label="Search resources"
                  placeholder="Search files by name, type or owner"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <Select
                aria-label="Sort resources"
                value={sort}
                onChange={(event) => setSort(event.target.value as typeof sort)}
              >
                <option value="recent">Newest first</option>
                <option value="name">Name A-Z</option>
                <option value="size">Largest first</option>
              </Select>
              <div className="ew-view-toggle" role="group" aria-label="Resource view">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={view === 'grid'}
                  onClick={() => setView('grid')}
                >
                  <LayoutGrid size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={view === 'list'}
                  onClick={() => setView('list')}
                >
                  <Rows3 size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            {visibleResources.length === 0 ? (
              <EduWorkspaceEmpty
                title="No resources match this view"
                description="Try another category or folder, clear the search or add a supported local file."
                action={<Button onClick={() => setUploadOpen(true)}>Upload resource</Button>}
              />
            ) : view === 'grid' ? (
              <div className="ew-resource-grid">
                {visibleResources.map((resource) => {
                  const Icon = fileIcon(resource.fileType);
                  return (
                    <article className="ew-resource-card" key={resource.id}>
                      <div className="ew-resource-card-top">
                        <span className="ew-file-icon">
                          <Icon size={19} aria-hidden="true" />
                        </span>
                        <div className="ew-card-actions">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${resource.starred ? 'Unstar' : 'Star'} ${resource.name}`}
                            onClick={() => {
                              updateResource({ ...resource, starred: !resource.starred });
                              announce(
                                `${resource.starred ? 'Removed star from' : 'Starred'} ${resource.name}.`,
                              );
                            }}
                          >
                            <Star
                              size={15}
                              fill={resource.starred ? 'currentColor' : 'none'}
                              aria-hidden="true"
                            />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Actions for ${resource.name}`}
                            onClick={() =>
                              setMenuOpenId(menuOpenId === resource.id ? null : resource.id)
                            }
                          >
                            <MoreHorizontal size={16} aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                      <strong className="ew-resource-name">{resource.name}</strong>
                      <p>
                        {formatBytes(resource.sizeBytes)} - {resource.owner}
                      </p>
                      <div className="ew-document-meta">
                        <Chip tone={resource.archived ? 'neutral' : 'blue'}>
                          {resource.archived ? 'Archived' : resource.fileType}
                        </Chip>
                        <span>
                          {state.folders.find((folder) => folder.id === resource.folderId)?.name ??
                            'Unfiled'}
                        </span>
                        <span>{formatDate(resource.uploadedAt)}</span>
                      </div>
                      {menuOpenId === resource.id && (
                        <div
                          className="ew-card-menu"
                          role="menu"
                          aria-label={`Resource actions for ${resource.name}`}
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setPreviewResource(resource);
                              setMenuOpenId(null);
                            }}
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMoveTarget(resource);
                              setMoveFolderId(resource.folderId ?? '');
                              setMenuOpenId(null);
                            }}
                          >
                            Move
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              updateResource({ ...resource, archived: !resource.archived });
                              setMenuOpenId(null);
                              announce(
                                `${resource.archived ? 'Restored' : 'Archived'} ${resource.name}.`,
                              );
                            }}
                          >
                            {resource.archived ? 'Restore' : 'Archive'}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              downloadResource(resource);
                              setMenuOpenId(null);
                            }}
                          >
                            Download content
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="ew-danger-item"
                            onClick={() => {
                              setDeleteResourceTarget(resource);
                              setMenuOpenId(null);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                      <div className="ew-resource-card-actions">
                        <Button
                          variant="secondary"
                          size="small"
                          onClick={() => setPreviewResource(resource)}
                        >
                          <Eye size={14} aria-hidden="true" />
                          Preview
                        </Button>
                        <Button
                          variant="ghost"
                          size="small"
                          onClick={() => {
                            setMoveTarget(resource);
                            setMoveFolderId(resource.folderId ?? '');
                          }}
                        >
                          <FolderInput size={14} aria-hidden="true" />
                          Move
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="ew-table-wrap">
                <table className="ew-table">
                  <thead>
                    <tr>
                      <th>File name</th>
                      <th>Type</th>
                      <th>Size</th>
                      <th>Folder</th>
                      <th>Uploaded</th>
                      <th>Owner</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleResources.map((resource) => (
                      <tr key={resource.id}>
                        <td>
                          <strong>{resource.name}</strong>
                        </td>
                        <td>{resource.fileType}</td>
                        <td>{formatBytes(resource.sizeBytes)}</td>
                        <td>
                          {state.folders.find((folder) => folder.id === resource.folderId)?.name ??
                            'Unfiled'}
                        </td>
                        <td>{formatDate(resource.uploadedAt)}</td>
                        <td>{resource.owner}</td>
                        <td>
                          <div className="ew-inline-actions">
                            <Button
                              variant="ghost"
                              size="small"
                              aria-label={`Preview ${resource.name}`}
                              onClick={() => setPreviewResource(resource)}
                            >
                              <Eye size={14} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="small"
                              aria-label={`Move ${resource.name}`}
                              onClick={() => {
                                setMoveTarget(resource);
                                setMoveFolderId(resource.folderId ?? '');
                              }}
                            >
                              <FolderInput size={14} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="small"
                              aria-label={`Download ${resource.name}`}
                              onClick={() => downloadResource(resource)}
                            >
                              <Download size={14} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="small"
                              aria-label={`Delete ${resource.name}`}
                              onClick={() => setDeleteResourceTarget(resource)}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>

      <EduWorkspaceDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        title="Upload resources"
        description="Files are read in this browser only and never uploaded in preview mode."
        wide
      >
        <div
          className={`ew-dropzone ${dragActive ? 'ew-dropzone-active' : ''}`}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragActive(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            if (event.dataTransfer.files.length) handleFiles(event.dataTransfer.files);
          }}
        >
          <span className="ew-dropzone-icon">
            <Upload size={22} aria-hidden="true" />
          </span>
          <strong>Drag and drop files here</strong>
          <p>
            Or browse from this device. Supported preview types: PDF, TXT, CSV, PNG and JPG. DOCX,
            PPTX and XLSX metadata can be saved without content preview.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={RESOURCE_ACCEPT}
            className="ew-sr-only"
            aria-label="Browse files"
            onChange={(event) => {
              if (event.target.files) handleFiles(event.target.files);
              event.target.value = '';
            }}
          />
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            Browse Files
          </Button>
          <small>Local preview limit: 10 MB per file. Unsupported file types are rejected.</small>
        </div>

        {uploadEntries.length > 0 && (
          <div className="ew-upload-list">
            {uploadEntries.map((entry) => (
              <article className="ew-upload-item" key={entry.id}>
                <div className="ew-upload-item-head">
                  <div>
                    <strong>{entry.name}</strong>
                    <span>
                      {formatBytes(entry.size)} -{' '}
                      {entry.type === 'OTHER'
                        ? fileExtension(entry.name).toUpperCase() || 'Unknown'
                        : entry.type}
                    </span>
                  </div>
                  <div className="ew-inline-actions">
                    <Chip
                      tone={
                        entry.status === 'error'
                          ? 'amber'
                          : entry.status === 'ready'
                            ? 'green'
                            : 'blue'
                      }
                    >
                      {entry.status === 'error'
                        ? 'Invalid'
                        : entry.status === 'ready'
                          ? 'Validated'
                          : entry.status === 'reading'
                            ? 'Reading locally'
                            : 'Checking'}
                    </Chip>
                    <Button
                      variant="ghost"
                      size="small"
                      aria-label={`Remove ${entry.name}`}
                      onClick={() => removeEntry(entry.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                <ProgressBar
                  value={entry.progress}
                  label={`${entry.name} upload preparation progress`}
                />
                <p className={entry.status === 'error' ? 'ew-error-text' : 'ew-inline-note'}>
                  {entry.message}
                </p>
                {entry.status === 'ready' && (
                  <Button variant="ghost" size="small" onClick={() => setPreviewEntry(entry)}>
                    <Eye size={14} aria-hidden="true" />
                    Preview
                  </Button>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="ew-form-grid ew-form-grid-2">
          <div>
            <label className="ew-field-label" htmlFor="upload-folder">
              Destination folder
            </label>
            <Select
              id="upload-folder"
              value={uploadFolderId}
              onChange={(event) => setUploadFolderId(event.target.value)}
            >
              <option value="">Unfiled</option>
              {state.folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="upload-project">
              Associate with project
            </label>
            <Select
              id="upload-project"
              value={uploadProjectId}
              onChange={(event) => setUploadProjectId(event.target.value)}
            >
              <option value="">No project</option>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <p className="ew-inline-note">
          Only small local preview metadata and supported text content are stored in this browser.
          Images and PDFs are previewed from the selected file for this session; cloud storage is
          not connected.
        </p>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setUploadOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={saveUploadEntries}
            disabled={!uploadEntries.some((entry) => entry.status === 'ready')}
          >
            Add {uploadEntries.filter((entry) => entry.status === 'ready').length || ''} to library
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={Boolean(folderForm)}
        onOpenChange={(open) => !open && setFolderForm(null)}
        title={folderForm?.id ? 'Rename folder' : 'Create a folder'}
        description="Folder changes are stored in this browser preview only."
      >
        <div className="ew-form-grid">
          <label className="ew-field-label" htmlFor="library-folder-name">
            Folder name *
          </label>
          <Input
            id="library-folder-name"
            value={folderForm?.name ?? ''}
            onChange={(event) =>
              setFolderForm((current) =>
                current ? { ...current, name: event.target.value } : current,
              )
            }
            aria-invalid={Boolean(folderError)}
          />
          {folderError && <p className="ew-error-text">{folderError}</p>}
        </div>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setFolderForm(null)}>
            Cancel
          </Button>
          <Button onClick={handleFolderSubmit}>
            {folderForm?.id ? 'Save folder' : 'Create folder'}
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={Boolean(moveTarget)}
        onOpenChange={(open) => !open && setMoveTarget(null)}
        title="Move resource"
        description="Choose a folder for this file in the local preview library."
      >
        <div className="ew-form-grid">
          <label className="ew-field-label" htmlFor="move-resource-folder">
            Destination folder
          </label>
          <Select
            id="move-resource-folder"
            value={moveFolderId}
            onChange={(event) => setMoveFolderId(event.target.value)}
          >
            <option value="">Unfiled</option>
            {state.folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setMoveTarget(null)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (moveTarget) {
                moveResource(moveTarget.id, moveFolderId || null);
                announce(`Moved ${moveTarget.name}.`);
              }
              setMoveTarget(null);
            }}
          >
            Move file
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={Boolean(previewResource)}
        onOpenChange={(open) => !open && setPreviewResource(null)}
        title={previewResource?.name ?? 'Resource preview'}
        description={
          previewResource
            ? `${previewResource.fileType} - ${formatBytes(previewResource.sizeBytes)}`
            : ''
        }
        wide
      >
        {previewResource && (
          <div className="ew-preview-area">
            {previewResource.previewKind === 'text' && (
              <pre className="ew-text-preview">
                {previewResource.content || 'No text content was stored for this sample file.'}
              </pre>
            )}
            {previewResource.previewKind === 'spreadsheet' &&
              previewResource.fileType === 'CSV' &&
              previewResource.content && (
                <div className="ew-table-wrap">
                  <table className="ew-table">
                    <tbody>
                      {parseCsvPreview(previewResource.content).map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.map((cell, cellIndex) =>
                            rowIndex === 0 ? (
                              <th key={cellIndex}>{cell}</th>
                            ) : (
                              <td key={cellIndex}>{cell}</td>
                            ),
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            {previewResource.previewKind === 'spreadsheet' &&
              previewResource.fileType !== 'CSV' && (
                <div className="ew-preview-fallback">
                  <FileSpreadsheet size={24} aria-hidden="true" />
                  <strong>Spreadsheet processing is not connected</strong>
                  <p>
                    Only the file metadata is available in preview mode. XLSX cell preview requires
                    a backend document processor.
                  </p>
                  {previewResource.content && (
                    <pre className="ew-text-preview">{previewResource.content}</pre>
                  )}
                </div>
              )}
            {previewResource.previewKind === 'image' && (
              <div className="ew-preview-fallback">
                <ImageIcon size={24} aria-hidden="true" />
                <strong>Sample image reference</strong>
                <p>
                  This fictional sample resource has no embedded image binary. Uploaded PNG or JPG
                  files can be previewed locally in the upload dialog during this session.
                </p>
              </div>
            )}
            {previewResource.previewKind === 'pdf' && (
              <div className="ew-preview-fallback">
                <FileText size={24} aria-hidden="true" />
                <strong>PDF preview requires a local file</strong>
                <p>
                  Sample PDFs contain metadata only. An uploaded local PDF opens in the browser
                  built-in viewer when supported by the device browser.
                </p>
              </div>
            )}
            {previewResource.previewKind === 'none' && (
              <div className="ew-preview-fallback">
                <File size={24} aria-hidden="true" />
                <strong>Content preview is not supported for this format</strong>
                <p>
                  {previewResource.fileType} metadata is available, but the browser preview does not
                  process this document format. No extraction or conversion is claimed.
                </p>
              </div>
            )}
            <div className="ew-dialog-actions">
              <Button variant="secondary" onClick={() => setPreviewResource(null)}>
                Close
              </Button>
              {previewResource.content && (
                <Button onClick={() => downloadResource(previewResource)}>
                  <Download size={15} aria-hidden="true" />
                  Download local content
                </Button>
              )}
            </div>
          </div>
        )}
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={Boolean(previewEntry)}
        onOpenChange={(open) => !open && setPreviewEntry(null)}
        title={previewEntry?.name ?? 'Selected file preview'}
        description={
          previewEntry
            ? `${previewEntry.type} - ${formatBytes(previewEntry.size)} - local preview only`
            : ''
        }
        wide
      >
        {previewEntry && (
          <div className="ew-preview-area">
            {previewEntry.previewKind === 'text' && (
              <pre className="ew-text-preview">{previewEntry.content || 'Empty text file.'}</pre>
            )}
            {previewEntry.previewKind === 'spreadsheet' &&
              previewEntry.type === 'CSV' &&
              previewEntry.content && (
                <div className="ew-table-wrap">
                  <table className="ew-table">
                    <tbody>
                      {parseCsvPreview(previewEntry.content).map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.map((cell, cellIndex) =>
                            rowIndex === 0 ? (
                              <th key={cellIndex}>{cell}</th>
                            ) : (
                              <td key={cellIndex}>{cell}</td>
                            ),
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            {previewEntry.previewKind === 'image' && previewEntry.previewUrl && (
              <img
                className="ew-image-preview"
                src={previewEntry.previewUrl}
                alt={`Local preview of ${previewEntry.name}`}
              />
            )}
            {previewEntry.previewKind === 'pdf' && previewEntry.previewUrl && (
              <iframe
                className="ew-pdf-preview"
                src={previewEntry.previewUrl}
                title={`PDF preview of ${previewEntry.name}`}
              />
            )}
            {previewEntry.previewKind === 'none' && (
              <div className="ew-preview-fallback">
                <File size={24} aria-hidden="true" />
                <strong>Metadata only</strong>
                <p>
                  This format is accepted as a local file record, but content preview is not
                  supported in the browser preview.
                </p>
              </div>
            )}
            <div className="ew-dialog-actions">
              <Button variant="secondary" onClick={() => setPreviewEntry(null)}>
                Close preview
              </Button>
            </div>
          </div>
        )}
      </EduWorkspaceDialog>

      <EduWorkspaceConfirm
        open={Boolean(deleteResourceTarget)}
        onOpenChange={(open) => !open && setDeleteResourceTarget(null)}
        title="Delete this resource?"
        description={
          deleteResourceTarget
            ? `"${deleteResourceTarget.name}" will be removed from this browser preview.`
            : ''
        }
        confirmLabel="Delete file"
        onConfirm={() => {
          if (deleteResourceTarget) {
            deleteResource(deleteResourceTarget.id);
            announce(`Deleted "${deleteResourceTarget.name}".`);
          }
        }}
      />

      <EduWorkspaceConfirm
        open={Boolean(deleteFolderTarget)}
        onOpenChange={(open) => !open && setDeleteFolderTarget(null)}
        title="Delete this folder?"
        description="Files inside this folder will become Unfiled. The folder is removed from the local preview library."
        confirmLabel="Delete folder"
        onConfirm={() => {
          if (deleteFolderTarget) {
            deleteFolder(deleteFolderTarget);
            if (folderFilter === deleteFolderTarget) setFolderFilter('all');
            announce('Folder deleted; its files are now unfiled.');
          }
        }}
      />
    </EduWorkspaceLayout>
  );
}
