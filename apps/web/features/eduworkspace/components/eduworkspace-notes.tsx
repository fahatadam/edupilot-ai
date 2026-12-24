'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  Bold,
  CheckSquare,
  Code2,
  Copy,
  Heading2,
  Highlighter,
  Italic,
  Link2,
  List,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
} from 'lucide-react';
import { Button, Input, Select, Textarea } from '@edupilot/ui';
import { Panel, SectionHeader } from '@/components/dashboard/primitives';
import {
  EduWorkspaceAssistantPanel,
  EduWorkspaceConfirm,
  EduWorkspaceEmpty,
  EduWorkspaceLayout,
} from '@/features/eduworkspace/components/eduworkspace-shell';
import { useEduWorkspace } from '@/features/eduworkspace/eduworkspace-context';
import { formatDate } from '@/features/eduworkspace/utils';
import type { WorkspaceNote } from '@/types/eduworkspace';

const noteCategories: WorkspaceNote['category'][] = [
  'Lecture Notes',
  'Research Notes',
  'Personal Notes',
  'Study Notes',
  'Project Notes',
  'Important Ideas',
];

export function EduWorkspaceNotes() {
  const {
    state,
    createNote,
    updateNote,
    deleteNote,
    permanentDeleteNote,
    restoreNote,
    duplicateNote,
  } = useEduWorkspace();
  const [categoryFilter, setCategoryFilter] = useState<
    'All' | WorkspaceNote['category'] | 'Pinned' | 'Recently Deleted'
  >('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent' | 'title'>('recent');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceNote | null>(null);
  const [permanentTarget, setPermanentTarget] = useState<WorkspaceNote | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftCategory, setDraftCategory] = useState<WorkspaceNote['category']>('Lecture Notes');
  const [draftTags, setDraftTags] = useState('');
  const [dirty, setDirty] = useState(false);

  const activeNotes = useMemo(() => state.notes.filter((note) => !note.deleted), [state.notes]);
  const deletedNotes = useMemo(() => state.notes.filter((note) => note.deleted), [state.notes]);

  const visibleNotes = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return activeNotes
      .filter((note) => {
        if (categoryFilter === 'Recently Deleted') return false;
        if (categoryFilter === 'Pinned') return note.pinned;
        if (categoryFilter !== 'All') return note.category === categoryFilter;
        return !note.archived;
      })
      .filter((note) => {
        if (!cleanQuery) return true;
        return `${note.title} ${note.content} ${note.tags.join(' ')}`
          .toLowerCase()
          .includes(cleanQuery);
      })
      .sort((first, second) => {
        if (sort === 'title') return first.title.localeCompare(second.title);
        if (first.pinned !== second.pinned) return first.pinned ? -1 : 1;
        return second.updatedAt.localeCompare(first.updatedAt);
      });
  }, [activeNotes, categoryFilter, query, sort]);

  const selectedNote = state.notes.find((note) => note.id === selectedId) ?? null;

  useEffect(() => {
    if (categoryFilter === 'Recently Deleted') {
      setSelectedId(null);
      return;
    }
    if (!selectedNote && visibleNotes.length) {
      setSelectedId(visibleNotes[0]!.id);
    }
  }, [categoryFilter, selectedNote, visibleNotes]);

  useEffect(() => {
    if (!selectedNote) {
      setDraftTitle('');
      setDraftContent('');
      setDraftTags('');
      setDirty(false);
      return;
    }
    setDraftTitle(selectedNote.title);
    setDraftContent(selectedNote.content);
    setDraftCategory(selectedNote.category);
    setDraftTags(selectedNote.tags.join(', '));
    setDirty(false);
  }, [selectedId]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new') !== '1') return;
    const note = createNote({ category: 'Lecture Notes' });
    setSelectedId(note.id);
    setCategoryFilter('All');
    setStatusMessage('Created a new note in this browser preview.');
    // Run once for the ?new=1 entry point; createNote changes on provider state updates.
  }, []);

  function announce(message: string) {
    setStatusMessage(message);
  }

  function saveSelectedNote() {
    if (!selectedNote) return;
    updateNote({
      ...selectedNote,
      title: draftTitle.trim() || 'Untitled note',
      content: draftContent,
      category: draftCategory,
      tags: draftTags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    });
    setDirty(false);
    announce('Note saved in this browser preview.');
  }

  function applyFormat(before: string, after = '', placeholder = 'text') {
    const textarea = document.getElementById('note-content-editor') as HTMLTextAreaElement | null;
    const start = textarea?.selectionStart ?? draftContent.length;
    const end = textarea?.selectionEnd ?? draftContent.length;
    const selected = draftContent.slice(start, end) || placeholder;
    setDraftContent(
      `${draftContent.slice(0, start)}${before}${selected}${after}${draftContent.slice(end)}`,
    );
    setDirty(true);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  function addNewNote() {
    const note = createNote({
      category:
        categoryFilter === 'All'
          ? 'Lecture Notes'
          : categoryFilter === 'Pinned' || categoryFilter === 'Recently Deleted'
            ? 'Lecture Notes'
            : categoryFilter,
    });
    setCategoryFilter('All');
    setSelectedId(note.id);
    announce('Created a new note in this browser preview.');
  }

  const categoryCounts = noteCategories.map((category) => ({
    category,
    count: activeNotes.filter((note) => note.category === category).length,
  }));

  return (
    <EduWorkspaceLayout
      title="Notes"
      description="Capture lecture notes, research observations, project ideas and study reminders in an organised note workspace."
      breadcrumb="Notes"
      actions={
        <Button onClick={addNewNote}>
          <Plus size={15} aria-hidden="true" />
          New Note
        </Button>
      }
    >
      {statusMessage && (
        <p className="ew-status-note" role="status">
          {statusMessage}
        </p>
      )}

      <section className="ew-stat-grid" aria-label="Notes overview">
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <StickyNote size={18} aria-hidden="true" />
          </span>
          <div>
            <span>Total Notes</span>
            <strong>{activeNotes.length}</strong>
            <small>Active sample notes</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Sparkles size={18} aria-hidden="true" />
          </span>
          <div>
            <span>Recent Notes</span>
            <strong>
              {
                activeNotes.filter(
                  (note) => Date.now() - new Date(note.updatedAt).getTime() < 7 * 86400000,
                ).length
              }
            </strong>
            <small>Updated in last 7 days</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Pin size={18} aria-hidden="true" />
          </span>
          <div>
            <span>Pinned Notes</span>
            <strong>{activeNotes.filter((note) => note.pinned).length}</strong>
            <small>Quick reference items</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Tag size={18} aria-hidden="true" />
          </span>
          <div>
            <span>Notes by Category</span>
            <strong>{categoryCounts.filter((item) => item.count > 0).length}</strong>
            <small>Categories in use</small>
          </div>
        </div>
      </section>

      <div className="ew-notes-layout">
        <aside className="ew-notes-sidebar">
          <Panel>
            <SectionHeader title="Categories" description="Filter your notes." />
            <div className="ew-note-category-list">
              <button
                type="button"
                className={categoryFilter === 'All' ? 'ew-note-category-active' : ''}
                onClick={() => setCategoryFilter('All')}
              >
                All Notes
                <span>{activeNotes.filter((note) => !note.archived).length}</span>
              </button>
              {categoryCounts.map(({ category, count }) => (
                <button
                  type="button"
                  key={category}
                  className={categoryFilter === category ? 'ew-note-category-active' : ''}
                  onClick={() => setCategoryFilter(category)}
                >
                  {category}
                  <span>{count}</span>
                </button>
              ))}
              <button
                type="button"
                className={categoryFilter === 'Pinned' ? 'ew-note-category-active' : ''}
                onClick={() => setCategoryFilter('Pinned')}
              >
                <Pin size={13} aria-hidden="true" />
                Pinned
                <span>{activeNotes.filter((note) => note.pinned).length}</span>
              </button>
              <button
                type="button"
                className={categoryFilter === 'Recently Deleted' ? 'ew-note-category-active' : ''}
                onClick={() => setCategoryFilter('Recently Deleted')}
              >
                <Trash2 size={13} aria-hidden="true" />
                Recently Deleted
                <span>{deletedNotes.length}</span>
              </button>
            </div>
          </Panel>
          <EduWorkspaceAssistantPanel
            title="AI Note Assistant"
            contextLabel={selectedNote ? selectedNote.title : 'No note selected'}
            suggestions={[
              'Summarize these notes',
              'Convert notes into flashcards',
              'Generate study questions',
              'Organize lecture notes',
              'Explain a difficult concept',
            ]}
          />
        </aside>

        <section className="ew-notes-list-panel" aria-label="Notes list">
          {categoryFilter !== 'Recently Deleted' && (
            <div className="ew-notes-list-toolbar">
              <div className="ew-search-field">
                <Search size={15} aria-hidden="true" />
                <Input
                  aria-label="Search notes"
                  placeholder="Search notes and tags"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <div className="ew-notes-list-row">
                <Select
                  aria-label="Sort notes"
                  value={sort}
                  onChange={(event) => setSort(event.target.value as typeof sort)}
                >
                  <option value="recent">Recently updated</option>
                  <option value="title">Title A-Z</option>
                </Select>
                <Button variant="secondary" size="small" onClick={addNewNote}>
                  <Plus size={14} aria-hidden="true" />
                  New
                </Button>
              </div>
            </div>
          )}

          {categoryFilter === 'Recently Deleted' ? (
            <div className="ew-deleted-notes">
              {deletedNotes.length === 0 ? (
                <EduWorkspaceEmpty
                  title="Recently Deleted is empty"
                  description="Deleted notes appear here until you restore or permanently remove them."
                />
              ) : (
                deletedNotes.map((note) => (
                  <article key={note.id} className="ew-note-item">
                    <div>
                      <strong>{note.title}</strong>
                      <span>{note.category} - deleted note</span>
                    </div>
                    <div className="ew-inline-actions">
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => {
                          restoreNote(note.id);
                          announce(`Restored "${note.title}".`);
                        }}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        Restore
                      </Button>
                      <Button
                        variant="ghost"
                        size="small"
                        aria-label={`Delete ${note.title} permanently`}
                        onClick={() => setPermanentTarget(note)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </Button>
                    </div>
                  </article>
                ))
              )}
            </div>
          ) : visibleNotes.length === 0 ? (
            <EduWorkspaceEmpty
              title="No notes match this view"
              description="Try another category, clear the search or create a new note."
            />
          ) : (
            <div className="ew-note-list">
              {visibleNotes.map((note) => (
                <button
                  type="button"
                  key={note.id}
                  className={`ew-note-item ${selectedId === note.id ? 'ew-note-item-active' : ''}`}
                  onClick={() => setSelectedId(note.id)}
                >
                  <div className="ew-note-item-heading">
                    <strong>{note.title}</strong>
                    {note.pinned && <Pin size={13} aria-label="Pinned" />}
                  </div>
                  <p>{note.content.replace(/[#*`>-]/g, '').slice(0, 96) || 'Empty note'}</p>
                  <div className="ew-note-item-meta">
                    <span>{note.category}</span>
                    <span>{formatDate(note.updatedAt)}</span>
                  </div>
                  {note.tags.length > 0 && (
                    <div className="ew-tag-row">
                      {note.tags.slice(0, 3).map((tag) => (
                        <span key={tag}>#{tag}</span>
                      ))}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="ew-note-editor-panel" aria-label="Note editor">
          {!selectedNote ? (
            <EduWorkspaceEmpty
              title="Select a note to begin"
              description="Choose a sample note from the list or create a new one."
              action={<Button onClick={addNewNote}>Create note</Button>}
            />
          ) : (
            <Panel>
              <div className="ew-note-editor-head">
                <div>
                  <span className="ew-field-label">
                    Last modified {formatDate(selectedNote.updatedAt)}
                  </span>
                  <Input
                    className="ew-note-title-input"
                    aria-label="Note title"
                    value={draftTitle}
                    onChange={(event) => {
                      setDraftTitle(event.target.value);
                      setDirty(true);
                    }}
                  />
                </div>
                <div className="ew-inline-actions">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={selectedNote.pinned ? 'Unpin note' : 'Pin note'}
                    onClick={() => {
                      updateNote({ ...selectedNote, pinned: !selectedNote.pinned });
                      announce(selectedNote.pinned ? 'Note unpinned.' : 'Note pinned.');
                    }}
                  >
                    {selectedNote.pinned ? (
                      <PinOff size={16} aria-hidden="true" />
                    ) : (
                      <Pin size={16} aria-hidden="true" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Duplicate note"
                    onClick={() => {
                      const copy = duplicateNote(selectedNote.id);
                      if (copy) {
                        setSelectedId(copy.id);
                        announce('Note duplicated in this browser preview.');
                      }
                    }}
                  >
                    <Copy size={16} aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Archive note"
                    onClick={() => {
                      updateNote({ ...selectedNote, archived: !selectedNote.archived });
                      announce(
                        selectedNote.archived ? 'Note restored from archive.' : 'Note archived.',
                      );
                    }}
                  >
                    <Archive size={16} aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete note"
                    onClick={() => setDeleteTarget(selectedNote)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <div className="ew-note-format-row" role="toolbar" aria-label="Note formatting">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Heading"
                  onClick={() => applyFormat('## ', '', 'Heading')}
                >
                  <Heading2 size={15} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Bold"
                  onClick={() => applyFormat('**', '**', 'bold text')}
                >
                  <Bold size={15} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Italic"
                  onClick={() => applyFormat('*', '*', 'italic text')}
                >
                  <Italic size={15} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Highlight"
                  onClick={() => applyFormat('==', '==', 'highlighted text')}
                >
                  <Highlighter size={15} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Bulleted list"
                  onClick={() => applyFormat('\n- ', '', 'List item')}
                >
                  <List size={15} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Checklist"
                  onClick={() => applyFormat('\n- [ ] ', '', 'Checklist item')}
                >
                  <CheckSquare size={15} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Code block"
                  onClick={() => applyFormat('```\n', '\n```', 'code')}
                >
                  <Code2 size={15} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Insert link"
                  onClick={() => applyFormat('[', '](https://example.com)', 'link text')}
                >
                  <Link2 size={15} aria-hidden="true" />
                </Button>
              </div>

              <label className="ew-field-label" htmlFor="note-content-editor">
                Note content
              </label>
              <Textarea
                id="note-content-editor"
                rows={13}
                value={draftContent}
                onChange={(event) => {
                  setDraftContent(event.target.value);
                  setDirty(true);
                }}
                placeholder="Write your note content..."
              />

              <div className="ew-note-meta-grid">
                <div>
                  <label className="ew-field-label" htmlFor="note-category-select">
                    Category
                  </label>
                  <Select
                    id="note-category-select"
                    value={draftCategory}
                    onChange={(event) => {
                      setDraftCategory(event.target.value as WorkspaceNote['category']);
                      setDirty(true);
                    }}
                  >
                    {noteCategories.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="ew-field-label" htmlFor="note-tags-input">
                    Tags (comma separated)
                  </label>
                  <Input
                    id="note-tags-input"
                    value={draftTags}
                    onChange={(event) => {
                      setDraftTags(event.target.value);
                      setDirty(true);
                    }}
                    placeholder="statistics, exam, research"
                  />
                </div>
              </div>
              <div className="ew-note-editor-footer">
                <span>{dirty ? 'Unsaved local changes' : 'Saved in this browser preview'}</span>
                <div className="ew-inline-actions">
                  {selectedNote.tags.length > 0 && (
                    <Link className="d-text-link" href="/dashboard/workspace/tasks?new=1">
                      Turn into task
                    </Link>
                  )}
                  <Button onClick={saveSelectedNote} disabled={!dirty}>
                    Save note
                  </Button>
                </div>
              </div>
            </Panel>
          )}
        </section>
      </div>

      <EduWorkspaceConfirm
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Move note to Recently Deleted?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will stay recoverable from Recently Deleted in this browser preview.`
            : ''
        }
        confirmLabel="Delete note"
        onConfirm={() => {
          if (deleteTarget) {
            deleteNote(deleteTarget.id);
            setSelectedId(null);
            announce('Moved to Recently Deleted.');
          }
        }}
      />
      <EduWorkspaceConfirm
        open={Boolean(permanentTarget)}
        onOpenChange={(open) => !open && setPermanentTarget(null)}
        title="Delete note permanently?"
        description={
          permanentTarget
            ? `"${permanentTarget.title}" cannot be recovered after this local preview action.`
            : ''
        }
        confirmLabel="Delete permanently"
        onConfirm={() => {
          if (permanentTarget) {
            permanentDeleteNote(permanentTarget.id);
            announce('Note permanently removed from the local preview.');
          }
        }}
      />
    </EduWorkspaceLayout>
  );
}
