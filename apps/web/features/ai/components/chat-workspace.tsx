'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Compass,
  Plus,
  Search,
  Trash2,
  MessageSquare,
  Paperclip,
  ArrowUp,
  X,
  Copy,
  RotateCcw,
  BookOpen,
  FileText,
  Layers,
  Code2,
  Lightbulb,
  PanelLeft,
  ExternalLink,
} from 'lucide-react';
import { Button, Input, Textarea, Tooltip } from '@edupilot/ui';
import type { Agent, ChatMessage } from '@/types/dashboard';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import { Avatar, Chip, Empty, Modal, copyText } from '@/components/dashboard/primitives';
import { BrandMark } from '@/components/brand-mark';
import { mentorPrompts, tutorPrompts } from '@/data/mockConversations';
import { chatSchema } from '@/lib/dashboard/validation';
import { displayDate } from '@/lib/dashboard/state';

export function CodeBlock({ code }: { code: string }) {
  const { toast } = useDashboard();
  return (
    <div className="d-code-block">
      <div>
        <span>Code example</span>
        <button
          onClick={() =>
            void copyText(
              code,
              () => toast('Code example copied.'),
              () => toast('Clipboard unavailable. Select and copy the code manually.', 'error'),
            )
          }
        >
          <Copy size={12} />
          Copy code
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function Message({
  message,
  agent,
  conversationId,
  prompt,
  last,
}: {
  message: ChatMessage;
  agent: Agent;
  conversationId: string;
  prompt: string;
  last: boolean;
}) {
  const { state, toast, regenerate, busyConversations } = useDashboard();
  const assistant = message.role === 'assistant';
  return (
    <article className={`d-chat-message ${assistant ? 'd-message-assistant' : 'd-message-user'}`}>
      {assistant ? (
        <span className="d-agent-avatar">
          <BrandMark />
        </span>
      ) : (
        <Avatar src={state.student.avatar} name={state.student.firstName} size={31} />
      )}
      <div className="d-message-content">
        <div className="d-message-author">
          <strong>
            {assistant
              ? agent === 'edututor'
                ? 'EduTutor'
                : 'EduPilot Mentor'
              : state.student.firstName}
          </strong>
          {assistant && <Chip tone="neutral">Prepared demonstration</Chip>}
        </div>
        <div className="d-message-text">
          {message.content.split('\n\n').map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
        {message.attachmentNames?.length ? (
          <div className="d-message-files">
            {message.attachmentNames.map((name, index) => (
              <span key={`${index}-${name}`}>
                <FileText size={13} />
                {name}
                <small>filename preview</small>
              </span>
            ))}
          </div>
        ) : null}
        {message.code && <CodeBlock code={message.code} />}
        {message.reference && (
          <a
            className="d-chat-reference"
            href={message.reference.url}
            target="_blank"
            rel="noreferrer"
          >
            <BookOpen size={14} />
            <span>
              <strong>{message.reference.title}</strong>
              <small>Learning reference · not a retrieved citation</small>
            </span>
            <ExternalLink size={12} />
          </a>
        )}
        {assistant && (
          <div className="d-message-actions">
            <button
              aria-label="Copy demonstration response"
              onClick={() =>
                void copyText(
                  message.content + (message.code ? `\n\n${message.code}` : ''),
                  () => toast('Demonstration response copied.'),
                  () => toast('Clipboard unavailable. Select the response to copy it.', 'error'),
                )
              }
            >
              <Copy size={13} />
              Copy
            </button>
            {last && (
              <button
                aria-label="Regenerate demonstration response"
                disabled={busyConversations.includes(conversationId)}
                onClick={() => regenerate(conversationId, agent, message.id, prompt)}
              >
                <RotateCcw size={13} />
                Replay example
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function ChatWorkspace({ agent, embedded = false }: { agent: Agent; embedded?: boolean }) {
  const { state, createConversation, deleteConversation, sendMessage, busyConversations, toast } =
    useDashboard();
  const [selected, setSelected] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('Explain');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<{ name: string; size: number }[]>([]);
  const [error, setError] = useState('');
  const composer = useRef<HTMLTextAreaElement>(null),
    upload = useRef<HTMLInputElement>(null),
    bottom = useRef<HTMLDivElement>(null);
  const tutor = agent === 'edututor';
  const WelcomeHeading = embedded ? 'h2' : 'h1';
  const label = tutor ? 'EduTutor' : 'EduPilot Mentor';
  const conversations = state.conversations
    .filter((item) => item.agent === agent)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const filtered = conversations.filter((item) =>
    item.title.toLowerCase().includes(search.toLowerCase()),
  );
  const active = conversations.find((item) => item.id === selected);
  const busy = !!selected && busyConversations.includes(selected);
  const prompts = tutor ? tutorPrompts : mentorPrompts;
  const promptIcons = [Lightbulb, FileText, BookOpen, Layers, Code2, Compass];

  useEffect(() => {
    const prompt = new URLSearchParams(window.location.search).get('prompt');
    if (prompt) setDraft(prompt.slice(0, 4000));
  }, [agent]);
  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: 'nearest', behavior: 'auto' });
  }, [active?.messages.length, busy]);

  function choose(id: string | null) {
    activeRef.current = id;
    setSelected(id);
    setDraft('');
    setError('');
    setAttachments([]);
    setHistoryOpen(false);
  }
  function newChat() {
    const id = createConversation(agent);
    choose(id);
    composer.current?.focus();
  }
  function submit() {
    const result = chatSchema.safeParse(draft);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Write a valid message.');
      return;
    }
    const id = activeRef.current ?? createConversation(agent);
    activeRef.current = id;
    setSelected(id);
    if (
      sendMessage(
        id,
        agent,
        result.data,
        attachments.map((file) => file.name),
      )
    ) {
      setDraft('');
      setAttachments([]);
      setError('');
    }
  }
  function conversationList() {
    return (
      <div className="d-conversation-list">
        <Button variant="secondary" className="full-width" onClick={newChat}>
          <Plus size={16} />
          New Chat
        </Button>
        <div className="d-conversation-search">
          <Search size={14} />
          <Input
            aria-label={`Search ${label} conversations`}
            placeholder="Search conversations"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <span className="d-conversation-caption">YOUR DEMONSTRATIONS</span>
        {filtered.length ? (
          filtered.map((item) => (
            <div
              className={`d-conversation-item ${item.id === selected ? 'd-conversation-active' : ''}`}
              key={item.id}
            >
              <button
                className="d-conversation-select"
                onClick={() => choose(item.id)}
                aria-pressed={item.id === selected}
              >
                <MessageSquare size={15} />
                <span>
                  <strong>{item.title}</strong>
                  <small>{displayDate(item.updatedAt, state.preferences)}</small>
                </span>
              </button>
              <Tooltip text="Delete conversation">
                <button
                  className="d-conversation-delete"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => setDeleting(item.id)}
                >
                  <Trash2 size={13} />
                </button>
              </Tooltip>
            </div>
          ))
        ) : (
          <Empty
            title={search ? 'No conversations match' : 'A fresh start'}
            description={
              search ? 'Try another search term.' : 'Start a conversation to explore the interface.'
            }
          />
        )}
        <div className="d-chat-sidebar-note">
          <BookOpen size={16} />
          <p>
            Space for your curiosity.
            <br />
            <span>Every response is a prepared example.</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`d-chat-workspace ${embedded ? 'd-chat-embedded' : ''}`}>
      <aside className="d-conversation-sidebar" aria-label={`${label} conversations`}>
        {conversationList()}
      </aside>
      <section className="d-chat-main" aria-label={`${label} demonstration workspace`}>
        <div className="d-chat-toolbar">
          <Button
            variant="ghost"
            size="icon"
            className="d-chat-history-trigger"
            aria-label="Open conversation history"
            onClick={() => setHistoryOpen(true)}
          >
            <PanelLeft size={18} />
          </Button>
          <span className={`d-chat-tool-symbol ${!tutor ? 'd-mentor-symbol' : ''}`}>
            {tutor ? <Sparkles size={18} /> : <Compass size={18} />}
          </span>
          <div>
            <strong>{label}</strong>
            <span>{tutor ? 'Your academic thinking space' : 'Academic & career guidance'}</span>
          </div>
          <Chip tone="neutral">Frontend demo</Chip>
          <Button variant="ghost" size="small" onClick={newChat} aria-label="New conversation">
            <Plus size={16} />
            <span>New conversation</span>
          </Button>
        </div>
        <div className="d-chat-scroll">
          {!active?.messages.length ? (
            <div className="d-chat-welcome">
              <span className="d-chat-welcome-mark">
                <BrandMark />
              </span>
              <span className="d-eyebrow">ROOM FOR YOUR CURIOSITY</span>
              <WelcomeHeading>
                {tutor
                  ? `Hello, ${state.student.firstName}. What would you like to learn today?`
                  : 'Let’s give your ambitions a direction.'}
              </WelcomeHeading>
              <p>
                {tutor
                  ? "I'm here to help you understand concepts, explore ideas and improve your academic performance."
                  : 'Explore your strengths, define your ambitions and take one thoughtful step towards your future.'}
              </p>
              <div className="d-prompt-grid">
                {prompts.map((prompt, index) => {
                  const Icon = promptIcons[index] ?? Compass;
                  return (
                    <button
                      key={prompt}
                      onClick={() => {
                        setDraft(prompt);
                        setError('');
                        composer.current?.focus();
                      }}
                    >
                      <Icon size={18} />
                      <span>{prompt}</span>
                      <ArrowUp size={13} />
                    </button>
                  );
                })}
              </div>
              <p className="d-chat-demo-intro">
                Try the interface with authored examples. No AI model is connected.
              </p>
            </div>
          ) : (
            <div className="d-chat-messages">
              {!embedded && <h1 className="sr-only">{label} conversation</h1>}
              {active.messages.map((message, index) => (
                <Message
                  key={message.id}
                  message={message}
                  agent={agent}
                  conversationId={active.id}
                  prompt={
                    active.messages
                      .slice(0, index)
                      .reverse()
                      .find((item) => item.role === 'user')?.content ?? ''
                  }
                  last={index === active.messages.length - 1}
                />
              ))}
              {busy && (
                <div className="d-typing" role="status">
                  <span className="d-agent-avatar">
                    <BrandMark />
                  </span>
                  <span className="d-typing-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>Preparing a sample response…</span>
                </div>
              )}
              <div ref={bottom} />
            </div>
          )}
        </div>
        <form
          className="d-composer-area"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="d-composer">
            {attachments.length > 0 && (
              <div className="d-attachment-previews">
                {attachments.map((file, index) => (
                  <span key={`${index}-${file.name}`}>
                    <FileText size={13} />
                    <span>
                      {file.name}
                      <small>{Math.ceil(file.size / 1024)} KB · filename only</small>
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => setAttachments((items) => items.filter((_, i) => i !== index))}
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <Textarea
              ref={composer}
              aria-label={`Message ${label}`}
              aria-invalid={!!error}
              aria-describedby={error ? 'chat-message-error' : undefined}
              placeholder={
                tutor
                  ? `Ask a question or explore a topic… (${mode.toLowerCase()} mode)`
                  : 'What would you like to explore about your future?'
              }
              rows={2}
              maxLength={4000}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setError('');
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  if (!busy) submit();
                }
              }}
            />
            <div className="d-composer-controls">
              <input
                type="file"
                ref={upload}
                multiple
                accept=".pdf,.txt,.png,.jpg,.jpeg"
                className="sr-only"
                aria-label="Choose attachment filenames for preview"
                tabIndex={-1}
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? []);
                  if (
                    files.some((file) => file.size > 10 * 1024 * 1024) ||
                    files.length + attachments.length > 3
                  ) {
                    toast(
                      'Choose up to 3 files, each under 10 MB. Files are not uploaded.',
                      'error',
                    );
                  } else {
                    setAttachments((items) => [
                      ...items,
                      ...files.map((file) => ({ name: file.name.slice(0, 200), size: file.size })),
                    ]);
                    toast(
                      'Filenames added for preview. File contents are not read or uploaded.',
                      'info',
                    );
                  }
                  event.target.value = '';
                }}
              />
              <Tooltip text="Preview attachment filenames">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Attach a file"
                  disabled={busy}
                  onClick={() => upload.current?.click()}
                >
                  <Paperclip size={17} />
                </Button>
              </Tooltip>
              {tutor && (
                <select
                  aria-label="Learning mode"
                  value={mode}
                  onChange={(event) => setMode(event.target.value)}
                >
                  <option>Explain</option>
                  <option>Practise</option>
                  <option>Explore</option>
                </select>
              )}
              <span className="d-composer-count">{draft.length}/4,000</span>
              {draft && (
                <Tooltip text="Clear your draft">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Clear input"
                    onClick={() => {
                      setDraft('');
                      setError('');
                    }}
                  >
                    <X size={15} />
                  </Button>
                </Tooltip>
              )}
              <Button
                type="submit"
                size="icon"
                aria-label="Send message"
                disabled={busy || !draft.trim()}
                aria-busy={busy}
              >
                <ArrowUp size={19} />
              </Button>
            </div>
          </div>
          {error && (
            <p className="d-field-error" role="alert" id="chat-message-error">
              {error}
            </p>
          )}
          <p className="d-composer-disclaimer">
            Demonstration responses only · Attachments stay on your device · Shift + Enter for a new
            line
          </p>
        </form>
      </section>
      <Modal
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        title="Conversation history"
        description="Local demonstration conversations for this workspace."
      >
        {conversationList()}
      </Modal>
      <Modal
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this conversation?"
        description="This removes the conversation from the current frontend preview only."
      >
        <div className="d-modal-actions">
          <Button variant="secondary" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (deleting) {
                deleteConversation(deleting);
                if (selected === deleting) choose(null);
              }
              setDeleting(null);
            }}
          >
            Delete conversation
          </Button>
        </div>
      </Modal>
    </div>
  );
}
