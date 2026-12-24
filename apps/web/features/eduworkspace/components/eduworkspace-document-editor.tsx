'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Archive,
  ArrowLeft,
  Bold,
  Check,
  Code2,
  Copy,
  Download,
  FileDown,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Quote,
  Redo2,
  Save,
  Share2,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Undo2,
} from 'lucide-react';
import { Button, Input, Select } from '@edupilot/ui';
import { Chip } from '@/components/dashboard/primitives';
import {
  EduWorkspaceAssistantPanel,
  EduWorkspaceConfirm,
  EduWorkspaceDialog,
  EduWorkspaceEmpty,
  EduWorkspaceLayout,
} from '@/features/eduworkspace/components/eduworkspace-shell';
import { useEduWorkspace } from '@/features/eduworkspace/eduworkspace-context';
import {
  countWords,
  downloadTextFile,
  formatDateTime,
  slugifyFilename,
} from '@/features/eduworkspace/utils';
import type { WorkspaceDocument } from '@/types/eduworkspace';

function parseInline(text: string, keyPrefix: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|==[^=]+==|\*[^*]+\*)/g);
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    if (token.startsWith('**') && token.endsWith('**'))
      return <strong key={key}>{token.slice(2, -2)}</strong>;
    if (token.startsWith('__') && token.endsWith('__'))
      return <u key={key}>{token.slice(2, -2)}</u>;
    if (token.startsWith('~~') && token.endsWith('~~'))
      return <s key={key}>{token.slice(2, -2)}</s>;
    if (token.startsWith('`') && token.endsWith('`'))
      return <code key={key}>{token.slice(1, -1)}</code>;
    if (token.startsWith('==') && token.endsWith('=='))
      return <mark key={key}>{token.slice(2, -2)}</mark>;
    if (token.startsWith('*') && token.endsWith('*'))
      return <em key={key}>{token.slice(1, -1)}</em>;
    return <span key={key}>{token}</span>;
  });
}

function MarkdownPreview({ content }: { content: string }) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let codeBlock: string[] = [];
  let codeOpen = false;

  function flushCode(index: number) {
    if (!codeOpen) return;
    elements.push(
      <pre key={`code-${index}`}>
        <code>{codeBlock.join('\n')}</code>
      </pre>,
    );
    codeBlock = [];
    codeOpen = false;
  }

  lines.forEach((line, index) => {
    if (line.trim().startsWith('```')) {
      if (codeOpen) flushCode(index);
      else codeOpen = true;
      return;
    }
    if (codeOpen) {
      codeBlock.push(line);
      return;
    }
    if (!line.trim()) {
      elements.push(<div className="ew-preview-gap" key={`gap-${index}`} />);
      return;
    }
    if (line.startsWith('### ')) {
      elements.push(<h4 key={index}>{parseInline(line.slice(4), `h4-${index}`)}</h4>);
      return;
    }
    if (line.startsWith('## ')) {
      elements.push(<h3 key={index}>{parseInline(line.slice(3), `h3-${index}`)}</h3>);
      return;
    }
    if (line.startsWith('# ')) {
      elements.push(<h2 key={index}>{parseInline(line.slice(2), `h2-${index}`)}</h2>);
      return;
    }
    if (line.startsWith('> ')) {
      elements.push(
        <blockquote key={index}>{parseInline(line.slice(2), `q-${index}`)}</blockquote>,
      );
      return;
    }
    if (/^[-*] \[[ x]\] /i.test(line)) {
      const checked = /^[-*] \[x\] /i.test(line);
      elements.push(
        <div className="ew-preview-check" key={index}>
          <span aria-hidden="true">{checked ? '☑' : '☐'}</span>
          {parseInline(line.replace(/^[-*] \[[ x]\] /i, ''), `check-${index}`)}
        </div>,
      );
      return;
    }
    if (/^[-*] /.test(line)) {
      elements.push(
        <div className="ew-preview-bullet" key={index}>
          <span aria-hidden="true">•</span>
          {parseInline(line.slice(2), `bullet-${index}`)}
        </div>,
      );
      return;
    }
    if (/^\d+\. /.test(line)) {
      elements.push(<p key={index}>{parseInline(line, `num-${index}`)}</p>);
      return;
    }
    if (line.startsWith('|') && line.endsWith('|')) {
      if (/^\|[\s:|-]+\|$/.test(line)) return;
      elements.push(
        <div className="ew-preview-table-row" key={index}>
          {line
            .split('|')
            .slice(1, -1)
            .map((cell, cellIndex) => (
              <span key={cellIndex}>{parseInline(cell.trim(), `cell-${index}-${cellIndex}`)}</span>
            ))}
        </div>,
      );
      return;
    }
    elements.push(<p key={index}>{parseInline(line, `p-${index}`)}</p>);
  });
  flushCode(lines.length);
  return <div className="ew-document-preview">{elements}</div>;
}

export function EduWorkspaceDocumentEditor({ documentId }: { documentId: string }) {
  const router = useRouter();
  const { state, updateDocument, duplicateDocument, deleteDocument } = useEduWorkspace();
  const document = state.documents.find((item) => item.id === documentId);
  const [title, setTitle] = useState(document?.title ?? '');
  const [content, setContent] = useState(document?.content ?? '');
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [mode, setMode] = useState<'write' | 'preview' | 'split'>('write');
  const [showOutline, setShowOutline] = useState(true);
  const [showAssistant, setShowAssistant] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'unsaved' | 'saving'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState(document?.updatedAt ?? '');
  const [statusMessage, setStatusMessage] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareChecked, setShareChecked] = useState(document?.shared ?? false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!document) return;
    setTitle(document.title);
    setContent(document.content);
    setLastSavedAt(document.updatedAt);
    setShareChecked(document.shared);
    setSaveState('saved');
    setPast([]);
    setFuture([]);
  }, [documentId]);

  const outline = useMemo(
    () =>
      content
        .split('\n')
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => /^#{1,3} /.test(line))
        .map(({ line, index }) => ({
          level: line.match(/^#+/)?.[0].length ?? 1,
          text: line.replace(/^#{1,3} /, ''),
          index,
        })),
    [content],
  );

  if (!document) {
    return (
      <EduWorkspaceLayout
        title="Document not found"
        description="This document is not in the local preview workspace. It may have been deleted or reset."
        breadcrumb="Document Editor"
        hideSubnav
      >
        <EduWorkspaceEmpty
          title="This document is not available"
          description="Return to My Documents to open an existing sample document or create a new one."
          action={
            <Button asChild>
              <Link href="/dashboard/workspace/documents">Back to documents</Link>
            </Button>
          }
        />
      </EduWorkspaceLayout>
    );
  }

  function commitContent(next: string, recordHistory = true) {
    if (next === content) return;
    if (recordHistory) setPast((items) => [...items.slice(-49), content]);
    setFuture([]);
    setContent(next);
    setSaveState('unsaved');
  }

  function saveDocument(extra: Partial<WorkspaceDocument> = {}) {
    if (!document) return;
    setSaveState('saving');
    const updated: WorkspaceDocument = {
      ...document,
      ...extra,
      title: title.trim() || 'Untitled document',
      content,
    };
    updateDocument(updated);
    setLastSavedAt(new Date().toISOString());
    setSaveState('saved');
    setStatusMessage('Saved to this browser preview. No backend database is connected.');
  }

  function replaceSelection(before: string, after = '', placeholder = 'text') {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || placeholder;
    const next = `${content.slice(0, start)}${before}${selected}${after}${content.slice(end)}`;
    commitContent(next);
    requestAnimationFrame(() => {
      textarea?.focus();
      const cursorStart = start + before.length;
      textarea?.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }

  function applyLinePrefix(prefix: string, placeholder: string) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? content.length;
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const nextBreak = content.indexOf('\n', end);
    const lineEnd = nextBreak === -1 ? content.length : nextBreak;
    const selected = content.slice(lineStart, lineEnd) || placeholder;
    const transformed = selected
      .split('\n')
      .map((line) => {
        let clean = line;
        while (/^(?:#{1,3} |> |- \[[ x]\] |- |\* |\d+\. )/i.test(clean)) {
          clean = clean.replace(/^(?:#{1,3} |> |- \[[ x]\] |- |\* |\d+\. )/i, '');
        }
        return `${prefix}${clean}`;
      })
      .join('\n');
    const next = `${content.slice(0, lineStart)}${transformed}${content.slice(lineEnd)}`;
    commitContent(next);
    requestAnimationFrame(() => textarea?.focus());
  }

  function insertBlock(block: string) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? content.length;
    const leading = start > 0 && content[start - 1] !== '\n' ? '\n\n' : '';
    const next = `${content.slice(0, start)}${leading}${block}\n\n${content.slice(end)}`;
    commitContent(next);
    requestAnimationFrame(() => textarea?.focus());
  }

  function undo() {
    if (!past.length) return;
    const previous = past[past.length - 1]!;
    setPast((items) => items.slice(0, -1));
    setFuture((items) => [content, ...items.slice(0, 49)]);
    setContent(previous);
    setSaveState('unsaved');
  }

  function redo() {
    if (!future.length) return;
    const next = future[0]!;
    setFuture((items) => items.slice(1));
    setPast((items) => [...items.slice(-49), content]);
    setContent(next);
    setSaveState('unsaved');
  }

  function handleExportTxt() {
    const filename = `${slugifyFilename(title) || 'edupilot-document'}.txt`;
    downloadTextFile(filename, `${title}\n\n${content}`);
    setStatusMessage(`Exported ${filename} locally. PDF and DOCX export are not connected yet.`);
    setExportOpen(false);
  }

  const saveLabel =
    saveState === 'saving'
      ? 'Saving locally...'
      : saveState === 'unsaved'
        ? 'Unsaved changes'
        : 'Saved locally';

  return (
    <EduWorkspaceLayout
      eyebrow="EDUWORKSPACE - DOCUMENT EDITOR"
      title={document.title}
      description="A focused academic writing canvas with local preview persistence and honest export states."
      breadcrumb="Document Editor"
      hideSubnav
      actions={
        <>
          <Button asChild variant="secondary">
            <Link href="/dashboard/workspace/documents">
              <ArrowLeft size={15} aria-hidden="true" />
              Documents
            </Link>
          </Button>
          <Button variant="secondary" onClick={() => setShowAssistant((value) => !value)}>
            AI Assistant
          </Button>
          <Button onClick={() => saveDocument()}>
            <Save size={15} aria-hidden="true" />
            Save
          </Button>
        </>
      }
    >
      <div className="ew-editor-topbar">
        <div className="ew-editor-title-block">
          <label className="ew-field-label" htmlFor="editor-title">
            Document title
          </label>
          <Input
            id="editor-title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setSaveState('unsaved');
            }}
          />
          <div className="ew-editor-meta">
            <Chip tone={saveState === 'saved' ? 'green' : 'amber'}>{saveLabel}</Chip>
            <span>Last saved: {lastSavedAt ? formatDateTime(lastSavedAt) : 'Not yet'}</span>
            <span>{countWords(content)} words</span>
            <span>{content.length} characters</span>
          </div>
        </div>
        <div className="ew-editor-actions">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Undo"
            onClick={undo}
            disabled={!past.length}
          >
            <Undo2 size={16} aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Redo"
            onClick={redo}
            disabled={!future.length}
          >
            <Redo2 size={16} aria-hidden="true" />
          </Button>
          <Button variant="secondary" onClick={() => setShareOpen(true)}>
            <Share2 size={15} aria-hidden="true" />
            Share
          </Button>
          <Button variant="secondary" onClick={() => setExportOpen(true)}>
            <FileDown size={15} aria-hidden="true" />
            Export
          </Button>
          <div className="ew-menu-wrap">
            <Button
              variant="ghost"
              size="icon"
              aria-label="More document actions"
              onClick={() => setMenuOpen((value) => !value)}
            >
              <MoreHorizontal size={17} aria-hidden="true" />
            </Button>
            {menuOpen && (
              <div className="ew-card-menu ew-editor-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowOutline((value) => !value);
                    setMenuOpen(false);
                  }}
                >
                  <PanelLeft size={14} aria-hidden="true" />
                  {showOutline ? 'Hide outline' : 'Show outline'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const copy = duplicateDocument(document.id);
                    setMenuOpen(false);
                    if (copy) {
                      setStatusMessage(`Duplicated as "${copy.title}".`);
                      router.push(`/dashboard/workspace/documents/${copy.id}`);
                    }
                  }}
                >
                  <Copy size={14} aria-hidden="true" />
                  Duplicate
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    saveDocument({ archived: true });
                    setMenuOpen(false);
                    setStatusMessage('Archived in this browser preview.');
                  }}
                >
                  <Archive size={14} aria-hidden="true" />
                  Archive
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="ew-danger-item"
                  onClick={() => {
                    setDeleteOpen(true);
                    setMenuOpen(false);
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {statusMessage && (
        <p className="ew-status-note" role="status">
          {statusMessage}
        </p>
      )}

      <div className="ew-editor-toolbar" role="toolbar" aria-label="Document formatting toolbar">
        <Select
          aria-label="Paragraph style"
          onChange={(event) => {
            const value = event.target.value;
            if (value === 'paragraph') applyLinePrefix('', 'Paragraph text');
            if (value === 'h1') applyLinePrefix('# ', 'Heading 1');
            if (value === 'h2') applyLinePrefix('## ', 'Heading 2');
            if (value === 'h3') applyLinePrefix('### ', 'Heading 3');
            if (value === 'quote') applyLinePrefix('> ', 'Quote');
            event.target.value = 'paragraph';
          }}
        >
          <option value="paragraph">Paragraph style</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="quote">Block quote</option>
        </Select>
        <span className="ew-toolbar-divider" />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Heading 1"
          onClick={() => applyLinePrefix('# ', 'Heading 1')}
        >
          <Heading1 size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Heading 2"
          onClick={() => applyLinePrefix('## ', 'Heading 2')}
        >
          <Heading2 size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Heading 3"
          onClick={() => applyLinePrefix('### ', 'Heading 3')}
        >
          <Heading3 size={16} aria-hidden="true" />
        </Button>
        <span className="ew-toolbar-divider" />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Bold"
          onClick={() => replaceSelection('**', '**', 'bold text')}
        >
          <Bold size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Italic"
          onClick={() => replaceSelection('*', '*', 'italic text')}
        >
          <Italic size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Underline"
          onClick={() => replaceSelection('__', '__', 'underlined text')}
        >
          <Underline size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Strikethrough"
          onClick={() => replaceSelection('~~', '~~', 'struck text')}
        >
          <Strikethrough size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Highlight"
          onClick={() => replaceSelection('==', '==', 'highlighted text')}
        >
          <span aria-hidden="true">H</span>
        </Button>
        <span className="ew-toolbar-divider" />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Bulleted list"
          onClick={() => applyLinePrefix('- ', 'List item')}
        >
          <List size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Numbered list"
          onClick={() => applyLinePrefix('1. ', 'List item')}
        >
          <ListOrdered size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Checklist"
          onClick={() => applyLinePrefix('- [ ] ', 'Checklist item')}
        >
          <ListChecks size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Block quote"
          onClick={() => applyLinePrefix('> ', 'Quoted text')}
        >
          <Quote size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Code block"
          onClick={() => insertBlock('```\ncode\n```')}
        >
          <Code2 size={16} aria-hidden="true" />
        </Button>
        <span className="ew-toolbar-divider" />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Insert link"
          onClick={() => replaceSelection('[', '](https://example.com)', 'link text')}
        >
          <Link2 size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Insert table"
          onClick={() => insertBlock('| Column 1 | Column 2 |\n| --- | --- |\n| Value | Value |')}
        >
          <Table2 size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Insert image placeholder"
          onClick={() => insertBlock('![Description](image-placeholder)')}
        >
          <ImageIcon size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Align left"
          onClick={() =>
            setStatusMessage(
              'Markdown preview uses left alignment. Alignment controls are interface previews in this frontend-only editor.',
            )
          }
        >
          <AlignLeft size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Align center"
          onClick={() =>
            setStatusMessage(
              'Markdown preview uses left alignment. Alignment controls are interface previews in this frontend-only editor.',
            )
          }
        >
          <AlignCenter size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Align right"
          onClick={() =>
            setStatusMessage(
              'Markdown preview uses left alignment. Alignment controls are interface previews in this frontend-only editor.',
            )
          }
        >
          <AlignRight size={16} aria-hidden="true" />
        </Button>
        <span className="ew-toolbar-divider" />
        <div className="ew-view-toggle" role="group" aria-label="Editor view mode">
          <button type="button" aria-pressed={mode === 'write'} onClick={() => setMode('write')}>
            Write
          </button>
          <button type="button" aria-pressed={mode === 'split'} onClick={() => setMode('split')}>
            Split
          </button>
          <button
            type="button"
            aria-pressed={mode === 'preview'}
            onClick={() => setMode('preview')}
          >
            Preview
          </button>
        </div>
        <Button variant="ghost" size="small" onClick={() => setShowOutline((value) => !value)}>
          <PanelLeft size={14} aria-hidden="true" />
          Outline
        </Button>
        <Button variant="ghost" size="small" onClick={() => setShowAssistant((value) => !value)}>
          <PanelRight size={14} aria-hidden="true" />
          AI Panel
        </Button>
      </div>

      <div
        className={`ew-editor-layout ${showOutline ? '' : 'ew-editor-no-outline'} ${showAssistant ? 'ew-editor-with-assistant' : ''}`}
      >
        {showOutline && (
          <aside className="ew-outline-panel" aria-label="Document outline">
            <h2>Outline</h2>
            {outline.length ? (
              <ul>
                {outline.map((item) => (
                  <li
                    key={`${item.index}-${item.text}`}
                    className={`ew-outline-level-${item.level}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const position = content.split('\n').slice(0, item.index).join('\n').length;
                        textareaRef.current?.focus();
                        textareaRef.current?.setSelectionRange(position, position);
                        setStatusMessage(`Moved cursor to "${item.text}".`);
                      }}
                    >
                      {item.text}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ew-inline-note">Add headings (#) to build an outline.</p>
            )}
            <div className="ew-outline-help">
              <strong>Formatting guide</strong>
              <span># Heading 1</span>
              <span>## Heading 2</span>
              <span>**bold** *italic*</span>
              <span>- bullet list</span>
            </div>
          </aside>
        )}

        <section className="ew-document-canvas" aria-label="Academic document page">
          {mode !== 'preview' && (
            <label className="ew-sr-only" htmlFor="document-content">
              Document content
            </label>
          )}
          <div className={`ew-editor-surfaces ew-editor-${mode}`}>
            {mode !== 'preview' && (
              <textarea
                id="document-content"
                ref={textareaRef}
                className="ew-document-textarea"
                value={content}
                onChange={(event) => commitContent(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                    event.preventDefault();
                    saveDocument();
                  }
                }}
                spellCheck
                placeholder="Start writing your academic document..."
              />
            )}
            {mode !== 'write' && <MarkdownPreview content={content} />}
          </div>
        </section>

        {showAssistant && (
          <aside className="ew-editor-assistant">
            <EduWorkspaceAssistantPanel
              title="Document AI Assistant"
              contextLabel={`${title || 'Untitled document'} (${countWords(content)} words)`}
              suggestions={[
                'Improve my writing',
                'Correct grammar',
                'Rewrite academically',
                'Summarize selected content',
                'Expand a paragraph',
                'Generate an outline',
              ]}
            />
          </aside>
        )}
      </div>

      <EduWorkspaceDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        title="Export document"
        description="Choose an export format. Only local TXT export is implemented in preview mode."
      >
        <div className="ew-export-options">
          <button type="button" onClick={handleExportTxt}>
            <Download size={18} aria-hidden="true" />
            <div>
              <strong>Plain text (.txt)</strong>
              <span>Available now - downloads your title and document content locally.</span>
            </div>
          </button>
          <button type="button" disabled>
            <FileDown size={18} aria-hidden="true" />
            <div>
              <strong>PDF (.pdf)</strong>
              <span>Pending - needs a connected document export service.</span>
            </div>
          </button>
          <button type="button" disabled>
            <FileDown size={18} aria-hidden="true" />
            <div>
              <strong>Word document (.docx)</strong>
              <span>Pending - needs a connected document export service.</span>
            </div>
          </button>
        </div>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setExportOpen(false)}>
            Close
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        title="Share document"
        description="Sharing is not connected in frontend preview. This only updates the local sample status."
      >
        <label className="ew-checkbox-row">
          <input
            type="checkbox"
            checked={shareChecked}
            onChange={(event) => setShareChecked(event.target.checked)}
          />
          Mark this sample document as shared in the preview library
        </label>
        <p className="ew-inline-note">
          No link is generated and no other person can access this document. A connected backend
          must enforce ownership and sharing permissions.
        </p>
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setShareOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              saveDocument({
                shared: shareChecked,
                status: shareChecked
                  ? 'Shared'
                  : document.status === 'Shared'
                    ? 'Draft'
                    : document.status,
              });
              setShareOpen(false);
              setStatusMessage(
                shareChecked
                  ? 'Marked as shared in this browser preview only. No external sharing occurred.'
                  : 'Sharing turned off in this browser preview.',
              );
            }}
          >
            <Check size={15} aria-hidden="true" />
            Save preview setting
          </Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceConfirm
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this document?"
        description={`"${document.title}" will be removed from this browser preview. This cannot be undone.`}
        confirmLabel="Delete document"
        onConfirm={() => {
          deleteDocument(document.id);
          router.push('/dashboard/workspace/documents');
        }}
      />
    </EduWorkspaceLayout>
  );
}
