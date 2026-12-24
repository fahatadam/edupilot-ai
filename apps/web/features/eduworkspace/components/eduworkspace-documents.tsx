'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Copy,
  Download,
  FilePlus2,
  FileText,
  FolderInput,
  FolderPlus,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Rows3,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { Button, Input, Select } from '@edupilot/ui';
import { Chip, DemoLabel, Panel, SectionHeader } from '@/components/dashboard/primitives';
import {
  EduWorkspaceConfirm,
  EduWorkspaceDialog,
  EduWorkspaceEmpty,
  EduWorkspaceLayout,
} from '@/features/eduworkspace/components/eduworkspace-shell';
import { useEduWorkspace } from '@/features/eduworkspace/eduworkspace-context';
import { downloadTextFile, formatDate, slugifyFilename } from '@/features/eduworkspace/utils';
import type { WorkspaceDocument, WorkspaceDocumentType } from '@/types/eduworkspace';

const categories = [
  'All Documents',
  'My Documents',
  'Shared With Me',
  'Recent Documents',
  'Starred',
  'Archived',
] as const;

const templates: { type: WorkspaceDocumentType; description: string }[] = [
  { type: 'Blank Document', description: 'Start with an empty writing canvas.' },
  { type: 'Academic Assignment', description: 'Question, approach, notes and references.' },
  { type: 'Research Paper', description: 'Structured research paper outline.' },
  { type: 'Project Report', description: 'Overview, objectives, progress and next steps.' },
  { type: 'Meeting Notes', description: 'Attendees, agenda, decisions and actions.' },
  { type: 'SIWES Report', description: 'Placement overview and weekly reflection.' },
  { type: 'Study Notes', description: 'Key ideas, definitions and revision questions.' },
];

export function EduWorkspaceDocuments() {
  const router = useRouter();
  const {
    state,
    addFolder,
    renameFolder,
    deleteFolder,
    createDocument,
    updateDocument,
    deleteDocument,
    duplicateDocument,
    moveDocument,
  } = useEduWorkspace();
  const [category, setCategory] = useState<(typeof categories)[number]>('All Documents');
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'all'>('all');
  const [folderSearch, setFolderSearch] = useState('');
  const [documentSearch, setDocumentSearch] = useState('');
  const [sort, setSort] = useState<'recent' | 'name' | 'type'>('recent');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [statusMessage, setStatusMessage] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<WorkspaceDocumentType>('Blank Document');
  const [newFolder, setNewFolder] = useState<string>('');
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [folderError, setFolderError] = useState('');
  const [renameFolderId, setRenameFolderId] = useState<string | null>(null);
  const [renameFolderValue, setRenameFolderValue] = useState('');
  const [renameDocument, setRenameDocument] = useState<WorkspaceDocument | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [moveDocumentTarget, setMoveDocumentTarget] = useState<WorkspaceDocument | null>(null);
  const [moveFolderId, setMoveFolderId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceDocument | null>(null);
  const [folderDeleteTarget, setFolderDeleteTarget] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new') === '1') {
      setCreateOpen(true);
    }
  }, []);

  const filteredFolders = useMemo(
    () =>
      state.folders
        .filter((folder) => folder.name.toLowerCase().includes(folderSearch.trim().toLowerCase()))
        .sort((first, second) => first.name.localeCompare(second.name)),
    [folderSearch, state.folders],
  );

  const visibleDocuments = useMemo(() => {
    const query = documentSearch.trim().toLowerCase();
    return state.documents
      .filter((document) => {
        if (category === 'Archived') return document.archived;
        if (document.archived) return false;
        if (category === 'My Documents') return document.owner === 'Preview student';
        if (category === 'Shared With Me')
          return document.owner === 'Shared with me' || document.shared;
        if (category === 'Starred') return document.starred;
        if (category === 'Recent Documents') {
          return Date.now() - new Date(document.updatedAt).getTime() < 14 * 24 * 60 * 60 * 1000;
        }
        return true;
      })
      .filter((document) => selectedFolderId === 'all' || document.folderId === selectedFolderId)
      .filter((document) => {
        if (!query) return true;
        const folderName =
          state.folders.find((folder) => folder.id === document.folderId)?.name ?? '';
        return `${document.title} ${document.type} ${folderName}`.toLowerCase().includes(query);
      })
      .sort((first, second) => {
        if (sort === 'name') return first.title.localeCompare(second.title);
        if (sort === 'type') return first.type.localeCompare(second.type);
        return second.updatedAt.localeCompare(first.updatedAt);
      });
  }, [category, documentSearch, selectedFolderId, sort, state.documents, state.folders]);

  function announce(message: string) {
    setStatusMessage(message);
  }

  function handleCreateDocument() {
    if (!newTitle.trim()) {
      announce('Enter a document title before creating the document.');
      return;
    }
    const document = createDocument({
      title: newTitle,
      type: newType,
      folderId: newFolder || null,
    });
    setCreateOpen(false);
    setNewTitle('');
    setNewType('Blank Document');
    setNewFolder('');
    router.push(`/dashboard/workspace/documents/${document.id}`);
  }

  function handleCreateFolder() {
    const clean = newFolderName.trim();
    if (!clean) {
      setFolderError('Enter a folder name.');
      return;
    }
    addFolder(clean);
    setFolderError('');
    setNewFolderName('');
    setFolderDialogOpen(false);
    announce(`Created the folder "${clean}" in this browser preview.`);
  }

  function handleDownload(document: WorkspaceDocument) {
    const filename = `${slugifyFilename(document.title) || 'edupilot-document'}.txt`;
    downloadTextFile(filename, `${document.title}\n\n${document.content}`);
    announce(`Downloaded ${filename} as a plain text file.`);
  }

  const folderName = (id: string | null) =>
    id ? (state.folders.find((folder) => folder.id === id)?.name ?? 'Unfiled') : 'Unfiled';

  return (
    <EduWorkspaceLayout
      title="My Documents"
      description="Create, organise and manage academic documents with folders, templates and local preview persistence."
      breadcrumb="Documents"
      actions={
        <>
          <Button variant="secondary" onClick={() => setFolderDialogOpen(true)}>
            <FolderPlus size={15} aria-hidden="true" />
            New folder
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <FilePlus2 size={15} aria-hidden="true" />
            Create Document
          </Button>
        </>
      }
    >
      {statusMessage && (
        <p className="ew-status-note" role="status">
          {statusMessage}
        </p>
      )}

      <div className="ew-category-row" role="tablist" aria-label="Document categories">
        {categories.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={category === item}
            key={item}
            className={category === item ? 'ew-pill-active' : ''}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="ew-documents-layout">
        <aside className="ew-folder-sidebar">
          <Panel>
            <SectionHeader title="Folders" description="Create and organise document locations." />
            <label className="ew-field-label" htmlFor="folder-search">
              Search folders
            </label>
            <div className="ew-search-field">
              <Search size={15} aria-hidden="true" />
              <Input
                id="folder-search"
                placeholder="Find a folder"
                value={folderSearch}
                onChange={(event) => setFolderSearch(event.target.value)}
              />
            </div>
            <div className="ew-folder-list">
              <button
                type="button"
                className={selectedFolderId === 'all' ? 'ew-folder-active' : ''}
                onClick={() => setSelectedFolderId('all')}
              >
                <FolderInput size={15} aria-hidden="true" />
                All folders
                <span>{state.documents.filter((document) => !document.archived).length}</span>
              </button>
              {filteredFolders.map((folder) => (
                <div className="ew-folder-row" key={folder.id}>
                  <button
                    type="button"
                    className={selectedFolderId === folder.id ? 'ew-folder-active' : ''}
                    onClick={() => setSelectedFolderId(folder.id)}
                  >
                    {folder.name}
                    <span>
                      {state.documents.filter((document) => document.folderId === folder.id).length}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Rename folder ${folder.name}`}
                    onClick={() => {
                      setRenameFolderId(folder.id);
                      setRenameFolderValue(folder.name);
                    }}
                  >
                    <Pencil size={13} aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete folder ${folder.name}`}
                    onClick={() => setFolderDeleteTarget(folder.id)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>
            {filteredFolders.length === 0 && (
              <p className="ew-inline-note">No folders match this search.</p>
            )}
          </Panel>
          <Panel>
            <SectionHeader title="Format support" description="Preview behaviour" />
            <p className="ew-inline-note">
              Academic documents are edited as Markdown-style rich text in this preview. Plain text
              export downloads a real TXT file. PDF and DOCX export remain pending until backend
              document processing is connected.
            </p>
            <DemoLabel>Local browser storage only</DemoLabel>
          </Panel>
        </aside>

        <div className="ew-documents-main">
          <Panel>
            <div className="ew-documents-toolbar">
              <div className="ew-search-field">
                <Search size={15} aria-hidden="true" />
                <Input
                  aria-label="Search documents"
                  placeholder="Search by title, type or folder"
                  value={documentSearch}
                  onChange={(event) => setDocumentSearch(event.target.value)}
                />
              </div>
              <Select
                aria-label="Sort documents"
                value={sort}
                onChange={(event) => setSort(event.target.value as typeof sort)}
              >
                <option value="recent">Recently modified</option>
                <option value="name">Title A-Z</option>
                <option value="type">Document type</option>
              </Select>
              <div className="ew-view-toggle" role="group" aria-label="Document view">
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

            {visibleDocuments.length === 0 ? (
              <EduWorkspaceEmpty
                title="No documents match this view"
                description="Try another category, clear the search or create a new academic document."
                action={
                  <Button onClick={() => setCreateOpen(true)}>
                    <FilePlus2 size={15} aria-hidden="true" />
                    Create document
                  </Button>
                }
              />
            ) : view === 'grid' ? (
              <div className="ew-document-grid">
                {visibleDocuments.map((document) => (
                  <article className="ew-document-card" key={document.id}>
                    <div className="ew-document-card-top">
                      <span className="ew-file-icon">
                        <FileText size={18} aria-hidden="true" />
                      </span>
                      <div className="ew-card-actions">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${document.starred ? 'Unstar' : 'Star'} ${document.title}`}
                          onClick={() => {
                            updateDocument({ ...document, starred: !document.starred });
                            announce(
                              `${document.starred ? 'Removed star from' : 'Starred'} ${document.title}.`,
                            );
                          }}
                        >
                          <Star
                            size={15}
                            fill={document.starred ? 'currentColor' : 'none'}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Actions for ${document.title}`}
                          onClick={() =>
                            setMenuOpenId(menuOpenId === document.id ? null : document.id)
                          }
                        >
                          <MoreHorizontal size={16} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    <Link
                      href={`/dashboard/workspace/documents/${document.id}`}
                      className="ew-document-title"
                    >
                      {document.title}
                    </Link>
                    <p>{document.type}</p>
                    <div className="ew-document-meta">
                      <Chip
                        tone={
                          document.archived
                            ? 'neutral'
                            : document.status === 'Completed'
                              ? 'green'
                              : 'blue'
                        }
                      >
                        {document.archived ? 'Archived' : document.status}
                      </Chip>
                      <span>{folderName(document.folderId)}</span>
                      <span>{formatDate(document.updatedAt)}</span>
                    </div>
                    {menuOpenId === document.id && (
                      <div
                        className="ew-card-menu"
                        role="menu"
                        aria-label={`Document actions for ${document.title}`}
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() =>
                            router.push(`/dashboard/workspace/documents/${document.id}`)
                          }
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setRenameDocument(document);
                            setRenameTitle(document.title);
                            setMenuOpenId(null);
                          }}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            const copy = duplicateDocument(document.id);
                            setMenuOpenId(null);
                            if (copy) announce(`Duplicated ${document.title}.`);
                          }}
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMoveDocumentTarget(document);
                            setMoveFolderId(document.folderId ?? '');
                            setMenuOpenId(null);
                          }}
                        >
                          Move
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            updateDocument({ ...document, archived: !document.archived });
                            setMenuOpenId(null);
                            announce(
                              `${document.archived ? 'Restored' : 'Archived'} ${document.title}.`,
                            );
                          }}
                        >
                          {document.archived ? 'Restore' : 'Archive'}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            handleDownload(document);
                            setMenuOpenId(null);
                          }}
                        >
                          Download TXT
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="ew-danger-item"
                          onClick={() => {
                            setDeleteTarget(document);
                            setMenuOpenId(null);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="ew-table-wrap">
                <table className="ew-table">
                  <thead>
                    <tr>
                      <th>Document name</th>
                      <th>Type</th>
                      <th>Folder</th>
                      <th>Modified</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDocuments.map((document) => (
                      <tr key={document.id}>
                        <td>
                          <Link
                            className="ew-table-title"
                            href={`/dashboard/workspace/documents/${document.id}`}
                          >
                            <FileText size={15} aria-hidden="true" />
                            {document.title}
                          </Link>
                        </td>
                        <td>{document.type}</td>
                        <td>{folderName(document.folderId)}</td>
                        <td>{formatDate(document.updatedAt)}</td>
                        <td>
                          <Chip>{document.archived ? 'Archived' : document.status}</Chip>
                        </td>
                        <td>
                          <div className="ew-inline-actions">
                            <Button
                              variant="ghost"
                              size="small"
                              onClick={() => {
                                updateDocument({ ...document, starred: !document.starred });
                              }}
                              aria-label={`${document.starred ? 'Unstar' : 'Star'} ${document.title}`}
                            >
                              <Star
                                size={14}
                                fill={document.starred ? 'currentColor' : 'none'}
                                aria-hidden="true"
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="small"
                              onClick={() => {
                                setRenameDocument(document);
                                setRenameTitle(document.title);
                              }}
                              aria-label={`Rename ${document.title}`}
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="small"
                              onClick={() => {
                                const copy = duplicateDocument(document.id);
                                if (copy) announce(`Duplicated ${document.title}.`);
                              }}
                              aria-label={`Duplicate ${document.title}`}
                            >
                              <Copy size={14} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="small"
                              onClick={() => handleDownload(document)}
                              aria-label={`Download ${document.title} as TXT`}
                            >
                              <Download size={14} aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="small"
                              onClick={() => setDeleteTarget(document)}
                              aria-label={`Delete ${document.title}`}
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
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create a document"
        description="Choose an academic template and folder. The document is saved locally in this browser."
        wide
      >
        <div className="ew-form-grid">
          <label className="ew-field-label" htmlFor="new-document-title">
            Document title *
          </label>
          <Input
            id="new-document-title"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            placeholder="e.g. Research methods reflection"
          />
          <label className="ew-field-label" htmlFor="new-document-folder">
            Folder
          </label>
          <Select
            id="new-document-folder"
            value={newFolder}
            onChange={(event) => setNewFolder(event.target.value)}
          >
            <option value="">Unfiled</option>
            {state.folders.map((folder) => (
              <option value={folder.id} key={folder.id}>
                {folder.name}
              </option>
            ))}
          </Select>
        </div>
        <fieldset className="ew-template-grid">
          <legend>Document template</legend>
          {templates.map((template) => (
            <label
              key={template.type}
              className={newType === template.type ? 'ew-template-active' : ''}
            >
              <input
                type="radio"
                name="document-template"
                value={template.type}
                checked={newType === template.type}
                onChange={() => setNewType(template.type)}
              />
              <strong>{template.type}</strong>
              <span>{template.description}</span>
            </label>
          ))}
        </fieldset>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreateDocument}>Create and open</Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={folderDialogOpen}
        onOpenChange={setFolderDialogOpen}
        title="Create a folder"
        description="Folders help group documents in the local preview library."
      >
        <div className="ew-form-grid">
          <label className="ew-field-label" htmlFor="new-folder-name">
            Folder name *
          </label>
          <Input
            id="new-folder-name"
            value={newFolderName}
            onChange={(event) => setNewFolderName(event.target.value)}
            aria-invalid={Boolean(folderError)}
          />
          {folderError && <p className="ew-error-text">{folderError}</p>}
        </div>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setFolderDialogOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreateFolder}>Create folder</Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={Boolean(renameFolderId)}
        onOpenChange={(open) => !open && setRenameFolderId(null)}
        title="Rename folder"
        description="The folder name updates in this browser preview only."
      >
        <div className="ew-form-grid">
          <label className="ew-field-label" htmlFor="rename-folder-name">
            Folder name
          </label>
          <Input
            id="rename-folder-name"
            value={renameFolderValue}
            onChange={(event) => setRenameFolderValue(event.target.value)}
          />
        </div>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setRenameFolderId(null)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (renameFolderId) renameFolder(renameFolderId, renameFolderValue);
              setRenameFolderId(null);
              announce('Folder renamed in this browser preview.');
            }}
          >
            Save name
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={Boolean(renameDocument)}
        onOpenChange={(open) => !open && setRenameDocument(null)}
        title="Rename document"
        description="Update the visible title of this document."
      >
        <div className="ew-form-grid">
          <label className="ew-field-label" htmlFor="rename-document-title">
            Document title
          </label>
          <Input
            id="rename-document-title"
            value={renameTitle}
            onChange={(event) => setRenameTitle(event.target.value)}
          />
        </div>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setRenameDocument(null)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (renameDocument && renameTitle.trim()) {
                updateDocument({ ...renameDocument, title: renameTitle.trim() });
                announce('Document renamed in this browser preview.');
              }
              setRenameDocument(null);
            }}
          >
            Save title
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={Boolean(moveDocumentTarget)}
        onOpenChange={(open) => !open && setMoveDocumentTarget(null)}
        title="Move document"
        description="Choose a folder for this document."
      >
        <div className="ew-form-grid">
          <label className="ew-field-label" htmlFor="move-document-folder">
            Destination folder
          </label>
          <Select
            id="move-document-folder"
            value={moveFolderId}
            onChange={(event) => setMoveFolderId(event.target.value)}
          >
            <option value="">Unfiled</option>
            {state.folders.map((folder) => (
              <option value={folder.id} key={folder.id}>
                {folder.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setMoveDocumentTarget(null)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (moveDocumentTarget) {
                moveDocument(moveDocumentTarget.id, moveFolderId || null);
                announce(`Moved ${moveDocumentTarget.title}.`);
              }
              setMoveDocumentTarget(null);
            }}
          >
            Move document
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceConfirm
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this document?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be removed from this browser preview. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete document"
        onConfirm={() => {
          if (deleteTarget) {
            deleteDocument(deleteTarget.id);
            announce(`Deleted ${deleteTarget.title}.`);
          }
        }}
      />

      <EduWorkspaceConfirm
        open={Boolean(folderDeleteTarget)}
        onOpenChange={(open) => !open && setFolderDeleteTarget(null)}
        title="Delete this folder?"
        description="Documents inside the folder will be moved to Unfiled. The folder itself is removed from the local preview."
        confirmLabel="Delete folder"
        onConfirm={() => {
          if (folderDeleteTarget) {
            deleteFolder(folderDeleteTarget);
            if (selectedFolderId === folderDeleteTarget) setSelectedFolderId('all');
            announce('Folder deleted; its documents are now unfiled.');
          }
        }}
      />
    </EduWorkspaceLayout>
  );
}
